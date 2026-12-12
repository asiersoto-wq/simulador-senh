# Pasarela Simulador SENH ↔ TIA Portal (S7-1200)

El simulador funciona en el navegador y el navegador no puede hablar el protocolo de Siemens. Esta pasarela se ejecuta en el ordenador del profesor y hace de puente:

- **Entradas**: lo que el alumnado cablea a I0.0…I1.5 en el simulador se escribe en la CPU (%IB0 y %IB1).
- **Salidas**: lee %QB0 y %QB1 (Q0.0…Q1.1) y el estado RUN/STOP, y el simulador las aplica al montaje.

## Instalación
1. Instala Python 3 (python.org, marca «Add to PATH»).
2. En una consola: `pip install python-snap7 websockets`

## TIA Portal
1. Propiedades de la CPU → **Protección y seguridad → Mecanismos de conexión** → marca **Permitir acceso vía comunicación PUT/GET**. Nivel de acceso: **Acceso completo**.
2. Carga el proyecto en la CPU real o en **PLCSIM Advanced**. En PLCSIM Advanced crea la instancia con **PLCSIM Virtual Eth. Adapter** (TCP/IP) y la misma IP que la CPU del proyecto.
3. El programa usa las direcciones normales: entradas %I0.0…%I1.5 y salidas %Q0.0…%Q1.1.

> El PLCSIM normal (el que no es Advanced) no acepta conexiones de otros programas, así que con él no funciona.

## Arranque
```
python senh_pasarela_s7.py --plc KF1=192.168.0.1
```
`KF1` es la etiqueta del autómata en el esquema del simulador. Si en el esquema hay un solo autómata, se enlaza aunque el nombre no coincida. Para varios autómatas repite `--plc`.

En el simulador: botón **Autómata** → **Conectar** (dirección `ws://localhost:7410`). Pasa a **Probar** para dar tensión.

## Opciones
| Opción | Para qué |
|---|---|
| `--in-area M --in-start 100` | **Autómata real**: sus entradas físicas sobrescriben %I en cada ciclo. Con esta opción las entradas simuladas van a %MB100-%MB101 y el programa las lee de ahí (%M100.0 = I0.0 simulada). |
| `--api --plc KF1=NombreInstancia` | PLCSIM Advanced por su API (Windows, `pip install pythonnet`). Escribe las entradas directamente en la instancia. Si la ruta de la DLL es otra, pásala con `--dll`. |
| `--port 7410` | Puerto WebSocket. |
| `--rack 0 --slot 1` | Rack y slot de la CPU (S7-1200: 0 y 1). |

## Problemas típicos
- **«No conecta con …»**: revisa la IP, que la CPU o la instancia estén encendidas y que PUT/GET esté permitido.
- **Desde la página publicada no conecta**: algunos navegadores piden permiso para acceder a la red local, así que acéptalo. Si no deja, abre el simulador desde GitHub Pages o desde la carpeta descargada.
- **Las entradas no cambian en una CPU real**: usa `--in-area M` (ver arriba).
