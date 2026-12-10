# Mi Reforma · Urduliz

Aplicación **personal y local** para controlar el presupuesto de la reforma de una vivienda. Se mantiene la app macOS original, su identificador `com.admobility26.mireforma`, su diseño verde y su carpeta de datos. No hay servidor, cuentas nuevas ni claves de IA.

## Instalar la actualización

El flujo existente de GitHub Actions compila `MiReforma-AppleSilicon.dmg` y lo publica en [Releases](https://github.com/admobility26/MiReforma/releases). Versión 1.4.0 para macOS 13 o posterior, Apple Silicon. Cierra la versión anterior, sustituye la aplicación y abre la misma carpeta de reforma. No borres esa carpeta ni `tickets/`.

La firma es ad hoc, como en la versión anterior; no hay notarización de Apple. macOS puede pedir abrir desde Ajustes > Privacidad y seguridad > Abrir igualmente. No se utilizan artifacts de Actions.

## Categorías, compromisos y gráfica (1.4.0)

La pantalla de inicio es **Mi reforma por categorías**. Abre Electricidad, Pintura, Decoración o cualquier otra categoría y pulsa **Añadir en…**. Introduce lo que necesitas y su coste aproximado; proveedor, adjuntos y vínculo a un gasto anterior están en «Proveedor, adjuntos y otros detalles».

Cada categoría reúne necesidades y gastos existentes, sin repetir los gastos vinculados. Se distinguen lo que falta, los presupuestos recibidos, lo aceptado pendiente de pago, lo pagado y lo aplazado. La prioridad se cambia directamente en la tarjeta: Imprescindible, Importante o Puede esperar. Cambiarla ordena la lista; solo Aplazar excluye el coste.

**Comprar / aceptar** permite revisar el precio y su efecto en el presupuesto antes de pulsar **Aceptar y añadir a Gastos**. Se sustituye la estimación por el importe aceptado. Si ya lo has pagado completo, marca la casilla e indica fecha; aceptación y pago se guardan juntos. Para anticipos o mensualidades, acepta sin marcarla y abre **Pagos y cuotas**. Cada tarjeta aceptada muestra coste total, pagado y lo que queda por pagar; desde ella puedes gestionar cuotas o modificar el importe.

**Te quedaría disponible** descuenta todo lo aceptado (incluidas las mensualidades aún no pagadas), las necesidades activas y la reserva. Se mantiene visible al desplazarte. No representa el saldo bancario. El importe pagado se muestra por separado: pagar una cuota no vuelve a descontarla ni aumenta lo disponible.

La gráfica **¿En qué categorías gasto más?** ordena las categorías de mayor a menor. Puedes comparar el gasto aceptado (pagado + pendiente), la previsión completa (añade necesidades) o solo lo pagado. Barras, importes, porcentajes y etiquetas distinguen las tres partes. La gráfica y los totales siempre incluyen toda la reforma; los filtros solo reducen la lista inferior.

No cambia el formato de datos ni reescribe el archivo al abrir. Se conservan las copias automáticas, el historial de importes, las cuotas y los adjuntos de las versiones anteriores.

## Revisiones de importe y desviaciones (1.3.0)

En **Gastos → Modificar importe**, introduce el nuevo total, la fecha y el motivo. Se actualiza el mismo gasto: no se añade otro gasto ni se modifica el dinero pagado. También se puede acceder desde Editar gasto o desde Pagos y cuotas. Si hay cuotas, puedes aplicar la diferencia a una cuota concreta (por ejemplo, fin de obra) o dejarla sin repartir, con el mes de liquidación del gasto.

Cada revisión conserva el importe inicial de referencia y el historial de valores anteriores/nuevos. El asesor muestra la desviación por trabajo y acumulada, en euros y porcentaje; el registro de gastos y el CSV también incluyen referencia y desviación. La oferta inicial de una partida aceptada permanece intacta y se muestra además su total actual.

Ejemplo: presupuesto 4.000 €, pagado 1.000 €. Revisar el total a 4.600 € registra +600 € (+15 %), conserva 1.000 € pagados y deja 3.600 € pendientes. La previsión sube 600 €, aunque aún no se haya pagado el sobrecoste. Un descuento posterior también queda registrado, sin cambiar la referencia inicial.

Las cuotas y los pagos ya hechos limitan las reducciones: no puede rebajarse el total por debajo de lo pagado ni dejar cuotas pendientes superiores al saldo. Ajusta la cuota afectada o revisa el calendario. En gastos existentes, el formulario Editar conserva los pagos y remite a Modificar importe para revisar el total, evitando que un trabajo antes pagado se marque automáticamente como pagado por su nuevo importe.

Para nuevos presupuestos aceptados, la referencia es el importe aceptado. Para gastos antiguos sin historial, la referencia es el importe registrado al iniciar su seguimiento; no se reconstruyen cambios anteriores desconocidos. La suma de desviaciones compara los mismos gastos contra sus referencias, no el dinero aportado al presupuesto general.

En Reserva y escenarios puedes calcular una reserva del 10 % o 15 % del presupuesto total. El botón solo rellena el campo: revisa y guarda los ajustes. Es una elección de planificación, no una predicción de sobrecostes. La reserva no se consume ni modifica automáticamente al revisar un trabajo.

## Corrección 1.1.1

El mes previsto se elige con un desplegable de mes y año (por ejemplo, «Enero de 2027»), compatible con WKWebView de macOS. Evita el error «Mes previsto no válido» al escribir solo «Enero». El formato guardado sigue siendo `YYYY-MM`; no cambia los datos ni requiere una migración nueva. También se corrige el selector del registro de gastos y se conservan meses antiguos fuera del intervalo habitual.

## Planificación y asesor

- **Mi reforma por categorías**: compras y trabajos por categoría y prioridad Imprescindible, Importante o Puede esperar; estimación, oferta pendiente, proveedor, enlace, notas, mes previsto y adjuntos PDF/imagen de hasta 40 MB por archivo. Las partidas se pueden editar y aplazar.
- **Comprar / aceptar**: muestra cuánto cambia el coste final y el margen si aceptas una oferta. No guarda hasta pulsar Aceptar y añadir a Gastos. La oferta sustituye la estimación de la misma partida.
- **Aceptar**: crea un único gasto y guarda su vínculo con la partida. Si el gasto ya existía, elígelo en «Gasto ya registrado» al editar la partida: no se crea ni suma otro gasto.
- **Pagos y cuotas**: programa entregas iniciales, pagos intermedios y fin de obra con importe y mes (o sin mes todavía). La suma pendiente no puede superar el contrato menos lo ya pagado. Selecciona la cuota y registra solo el dinero entregado realmente, con su fecha; también puedes pagar parcialmente una cuota, cambiar su mes o corregir un pago. Quitar una cuota conserva los pagos hechos y devuelve solo el resto al saldo sin repartir.
- **Resumen**: Pagado realmente incluye solo desembolsos registrados. Te quedaría disponible es presupuesto menos coste final previsto y reserva: incluye todas las cuotas pendientes, sin volver a sumarlas.
- **Asesor y previsión**: coste final, reserva configurable en euros, margen, escenarios optimista/realista/pesimista, recomendaciones concretas y desglose mensual. Confirma que has introducido todos los pendientes. Las partidas de importe cero o trabajos necesarios aplazados impiden mostrar una previsión completa.

### Reglas que se pueden comprobar

Todos los cálculos se hacen en céntimos enteros; los escenarios redondean cada partida al céntimo.

```
Presupuesto = inicial + ampliaciones − retiradas
Comprometido = total de gastos registrados (incluye la parte ya pagada)
Coste final realista = comprometido + estimaciones activas sin gasto vinculado
Pendiente de desembolsar = comprometido − pagado + estimaciones activas
Margen = presupuesto − coste final
Margen tras reserva = margen − reserva
```

Una oferta pendiente se guarda separadamente y **no se suma ni sustituye la estimación hasta aceptarla**. Los escenarios aplican los porcentajes configurados únicamente a las estimaciones sin contratar; los compromisos permanecen fijos. La reserva no es un gasto ni se añade dos veces. Aplazar excluye una partida del coste previsto; aplazar una partida alta/media deja la previsión incompleta.

La previsión mensual reparte cada cuota pendiente en su mes, descontando sus pagos reales. El importe del contrato que aún no se ha repartido en cuotas utiliza el mes de liquidación del gasto. No comprueba liquidez bancaria. Lo que no tiene mes aparece en «Sin programar». Los pagos antiguos solo guardaban un total, así que se conservan como «Sin fecha de pago», sin inventar fechas.

Ejemplo: trabajo de 4.000 €, entrega inicial de 1.000 € y fin de obra de 3.000 €. Crear esas cuotas no suma pagos. Al registrar la entrega, el resumen muestra 1.000 € pagados y 3.000 € pendientes; la previsión mantiene 4.000 € de coste. Corregir ese pago restablece los 1.000 € pendientes de su cuota.

Para usarlo: Gastos → Pagos y cuotas → añade «Entrega inicial» y «Fin de obra / trabajo». Pulsa «Registrar pago» en la cuota correspondiente, indica fecha y cantidad realmente pagada y guarda. Las cuotas se añaden sobre lo pendiente: si ya pagaste un anticipo, no lo vuelvas a introducir como cuota futura. Para gastos con cuotas, los cambios de pagos se realizan en este panel para mantener la asignación.

La versión 1.2.0 conserva el formato v2 y añade campos opcionales. Los registros anteriores se abren sin cambios. Utiliza la versión actual para editar gastos con cuotas e historial; versiones anteriores no muestran ni gestionan su calendario.

El asesor usa reglas deterministas: presupuesto no definido → falta presupuesto; margen tras reserva negativo → no encaja; inventario incompleto → previsión incompleta; escenario pesimista negativo → ajustado; resto → encaja con reserva. Recomienda revisar partidas opcionales y programar importes sin mes. Depende de los datos introducidos; no estima trabajos omitidos.

### ContaPlusPro revisado

Referencia: [`admobility26/contaplusPro`, `src/lib/finance.ts`, `buildAdvice`](https://github.com/admobility26/contaplusPro/blob/b63a773c64b523ee7be488d9c73a1dc618788174/src/lib/finance.ts). Se adapta su enfoque de viabilidad explicada, escenario de estrés y gastos opcionales. Sus reglas sobre ingresos, deuda y cuentas bancarias no se trasladan a la reforma. El asesor disponible no usa un modelo de IA ni contiene un servicio de IA reutilizable: MiReforma sigue funcionando íntegramente sin conexión, sin claves ni envío de datos.

## Datos y recuperación

Se utiliza el mismo `registro_reforma.json` y `tickets/`. Al abrir un registro v1 se convierte **en memoria** al formato v2 conservando gastos, importes, categorías, tickets y campos desconocidos. Abrir la app no reescribe el archivo. En el siguiente guardado se crea una copia exacta del archivo anterior en `copias/` antes de escribir de forma atómica. Si falla la copia, no se sobrescribe el registro. También se rechazan formatos futuros, importes incoherentes y cambios externos desde la última lectura.

Se guarda una copia antes de cada sobrescritura, sin borrado automático. Quitar adjuntos o borrar gastos no borra los tickets físicos existentes. Si falla un guardado con adjuntos nuevos, solo se limpian esos nuevos archivos.

La versión 1.0.1 no puede abrir el formato v2. Para volver a ella: cierra la app, conserva aparte el registro actual y restaura la copia v1 de `copias/` como `registro_reforma.json`; deja `tickets/` en su sitio. Los cambios posteriores a esa copia no estarán en el registro restaurado. La actualización no modifica por sí sola el registro real del usuario ni instala otra aplicación independiente.

## Verificación reproducible

Sin dependencias para cálculos y compilación nativa:

```sh
npm test
swiftc src/ReformaStore.swift tests/StoreTests.swift -o /tmp/reforma-store-tests
/tmp/reforma-store-tests
npm run build
```

Pruebas de interfaz en Chromium y WebKit, con datos ficticios y un puente nativo en memoria:

```sh
npm install
npx playwright install chromium webkit
npm run test:ui
```

Cubren migración, adjunto PDF, aceptación, pagos parciales, fallo de guardado y reintento, configuración, renombrado de categoría, vínculo con gasto previo, recarga y ancho mínimo. Los tests nativos verifican copia exacta de v1, escritura v2 y rechazo de escritura obsoleta/incorrecta. No abren registros personales.
