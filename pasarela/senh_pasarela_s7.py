#!/usr/bin/env python3
"""Pasarela Simulador SENH <-> autómata Siemens S7-1200 (PLCSIM Advanced o CPU real).

El simulador (navegador) se conecta por WebSocket a ws://localhost:7410.
- Recibe del simulador las entradas %I0.0..%I1.5 y las escribe en la CPU.
- Lee de la CPU las salidas %Q0.0..%Q1.1 y el estado RUN/STOP y se las envía al simulador.

Modos:
  S7 (por defecto): protocolo S7 con python-snap7. En la CPU hay que permitir el acceso PUT/GET.
  --api: API de PLCSIM Advanced (solo Windows, con pythonnet). Escribe las entradas directamente en la instancia.

Ejemplos:
  python senh_pasarela_s7.py --plc KF1=192.168.0.1
  python senh_pasarela_s7.py --plc KF1=192.168.0.1 --in-area M --in-start 100     (CPU real: entradas en %MB100-%MB101)
  python senh_pasarela_s7.py --api --plc KF1=NombreInstanciaPLCSIM

Requisitos: pip install python-snap7 websockets   (con --api además: pip install pythonnet)
"""
import argparse
import asyncio
import json
import sys
import time

try:
    import websockets
except ImportError:
    sys.exit("Falta el paquete websockets:  pip install websockets")

N_BYTES = 2  # I0.0-I1.5 / Q0.0-Q1.1


class S7Link:
    """Conexión por protocolo S7 (python-snap7)."""

    def __init__(self, name, ip, rack, slot, in_area, in_start, out_area, out_start):
        try:
            import snap7  # noqa: F401
        except ImportError:
            sys.exit("Falta el paquete python-snap7:  pip install python-snap7")
        import snap7
        self.snap7 = snap7
        self.name, self.ip, self.rack, self.slot = name, ip, rack, slot
        self.in_area, self.in_start, self.out_area, self.out_start = in_area, in_start, out_area, out_start
        self.client = None
        self.err = ""
        self.next_try = 0

    def _ensure(self):
        if self.client is not None and self.client.get_connected():
            return True
        if time.time() < self.next_try:
            return False
        try:
            self.client = self.snap7.client.Client()
            self.client.connect(self.ip, self.rack, self.slot)
            self.err = ""
            print(f"[{self.name}] conectado a {self.ip}")
            return True
        except Exception as e:  # noqa: BLE001
            self.err = f"No conecta con {self.ip}: {e}"
            self.client = None
            self.next_try = time.time() + 3
            return False

    def read(self):
        """Devuelve (ok, run, q_bytes)."""
        if not self._ensure():
            return False, False, [0] * N_BYTES
        try:
            if self.out_area == "Q":
                q = self.client.ab_read(self.out_start, N_BYTES)
            else:
                q = self.client.mb_read(self.out_start, N_BYTES)
            try:
                run = "Run" in str(self.client.get_cpu_state())
            except Exception:  # noqa: BLE001
                run = True
            return True, run, list(q)
        except Exception as e:  # noqa: BLE001
            self.err = f"Error leyendo salidas: {e}"
            self._drop()
            return False, False, [0] * N_BYTES

    def write_inputs(self, data):
        if not self._ensure():
            return
        try:
            buf = bytearray(data[:N_BYTES])
            if self.in_area == "I":
                self.client.eb_write(self.in_start, N_BYTES, buf)
            else:
                self.client.mb_write(self.in_start, N_BYTES, buf)
        except Exception as e:  # noqa: BLE001
            self.err = f"Error escribiendo entradas: {e}"
            self._drop()

    def _drop(self):
        try:
            self.client.disconnect()
        except Exception:  # noqa: BLE001
            pass
        self.client = None
        self.next_try = time.time() + 2


class ApiLink:
    """PLCSIM Advanced: Siemens.Simatic.Simulation.Runtime.Api (Windows + pythonnet)."""

    def __init__(self, name, instance, dll):
        try:
            import clr  # noqa: F401  (pythonnet)
        except ImportError:
            sys.exit("Para --api hace falta pythonnet:  pip install pythonnet")
        import clr
        clr.AddReference(dll)
        from Siemens.Simatic.Simulation.Runtime import SimulationRuntimeManager  # type: ignore
        self.mgr = SimulationRuntimeManager
        self.name, self.instance = name, instance
        self.inst = None
        self.err = ""
        self.next_try = 0

    def _ensure(self):
        if self.inst is not None:
            return True
        if time.time() < self.next_try:
            return False
        try:
            self.inst = self.mgr.CreateInterface(self.instance)
            self.err = ""
            print(f"[{self.name}] conectado a la instancia {self.instance}")
            return True
        except Exception as e:  # noqa: BLE001
            self.err = f"No encuentro la instancia {self.instance}: {e}"
            self.next_try = time.time() + 3
            return False

    def read(self):
        if not self._ensure():
            return False, False, [0] * N_BYTES
        try:
            q = [int(self.inst.OutputArea.ReadByte(k)) for k in range(N_BYTES)]
            run = "Run" in str(self.inst.OperatingState)
            return True, run, q
        except Exception as e:  # noqa: BLE001
            self.err = f"Error leyendo salidas: {e}"
            self.inst = None
            return False, False, [0] * N_BYTES

    def write_inputs(self, data):
        if not self._ensure():
            return
        try:
            for k in range(N_BYTES):
                self.inst.InputArea.WriteByte(k, int(data[k]) & 0xFF)
        except Exception as e:  # noqa: BLE001
            self.err = f"Error escribiendo entradas: {e}"
            self.inst = None


class Bridge:
    def __init__(self, links, period):
        self.links = links
        self.period = period
        self.clients = set()
        self.last = {}

    def status(self):
        return {"type": "status", "plcs": {n: {"ok": not l.err and n in self.last, "err": l.err,
                                               "run": self.last.get(n, (0, False))[1],
                                               "q": self.last.get(n, ([0, 0], False))[0]} for n, l in self.links.items()}}

    async def broadcast(self, msg):
        data = json.dumps(msg)
        for ws in list(self.clients):
            try:
                await ws.send(data)
            except Exception:  # noqa: BLE001
                self.clients.discard(ws)

    async def handler(self, ws, *_):
        self.clients.add(ws)
        print("Simulador conectado")
        try:
            await ws.send(json.dumps(self.status()))
            async for raw in ws:
                try:
                    m = json.loads(raw)
                except ValueError:
                    continue
                if m.get("type") == "i":
                    link = self.links.get(m.get("plc")) or (next(iter(self.links.values())) if len(self.links) == 1 else None)
                    if link:
                        await asyncio.to_thread(link.write_inputs, [int(b) & 0xFF for b in m.get("bytes", [])] + [0] * N_BYTES)
                elif m.get("type") == "hello":
                    print("Autómatas en el esquema:", ", ".join(m.get("plcs", [])) or "(ninguno)")
        finally:
            self.clients.discard(ws)
            print("Simulador desconectado")

    async def poll(self):
        last_status = None
        while True:
            for name, link in self.links.items():
                ok, run, q = await asyncio.to_thread(link.read)
                if ok:
                    prev = self.last.get(name)
                    self.last[name] = (q, run)
                    if prev != (q, run):
                        await self.broadcast({"type": "q", "plc": name, "bytes": q, "run": run})
                else:
                    self.last.pop(name, None)
            st = json.dumps(self.status())
            if st != last_status:
                last_status = st
                await self.broadcast(json.loads(st))
            await asyncio.sleep(self.period)


def main():
    ap = argparse.ArgumentParser(description="Pasarela Simulador SENH <-> S7-1200 (TIA Portal / PLCSIM Advanced)")
    ap.add_argument("--plc", action="append", required=True,
                    help="NOMBRE=IP (o NOMBRE=instancia con --api). NOMBRE es la etiqueta del autómata en el esquema, p. ej. KF1")
    ap.add_argument("--rack", type=int, default=0)
    ap.add_argument("--slot", type=int, default=1, help="S7-1200: rack 0, slot 1")
    ap.add_argument("--in-area", choices=["I", "M"], default="I", help="dónde se escriben las entradas (I por defecto)")
    ap.add_argument("--in-start", type=int, default=None, help="primer byte (0 para I, 100 para M)")
    ap.add_argument("--out-area", choices=["Q", "M"], default="Q")
    ap.add_argument("--out-start", type=int, default=0)
    ap.add_argument("--api", action="store_true", help="usar la API de PLCSIM Advanced en lugar del protocolo S7")
    ap.add_argument("--dll", default=r"C:\Program Files (x86)\Common Files\Siemens\PLCSIMADV\API\6.0\Siemens.Simatic.Simulation.Runtime.Api.x64.dll")
    ap.add_argument("--port", type=int, default=7410)
    ap.add_argument("--period", type=float, default=0.05, help="segundos entre lecturas")
    a = ap.parse_args()
    in_start = a.in_start if a.in_start is not None else (0 if a.in_area == "I" else 100)
    links = {}
    for item in a.plc:
        name, _, target = item.partition("=")
        if not target:
            sys.exit(f"--plc {item}: usa NOMBRE=IP")
        links[name] = ApiLink(name, target, a.dll) if a.api else S7Link(name, target, a.rack, a.slot, a.in_area, in_start, a.out_area, a.out_start)
    br = Bridge(links, a.period)

    async def run():
        async with websockets.serve(br.handler, "localhost", a.port):
            print(f"Pasarela en ws://localhost:{a.port}  ·  autómatas: {', '.join(links)}")
            print("En el simulador: panel Autómata -> Conectar. Ctrl+C para salir.")
            await br.poll()

    try:
        asyncio.run(run())
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
