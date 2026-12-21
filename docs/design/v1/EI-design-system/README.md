# EI Evaluaciones — guía de integración
Referencia: https://ei-evaluaciones-demo.constantduck64.chatgpt.site

## Archivos
- ei-theme.css: tema claro para Tailwind 4 + shadcn. Tokens semánticos, colores de estado, tamaños, radios, sombras y clases prefijadas.
- ei-maqueta-original.css: copia exacta de la hoja de estilos de la maqueta publicada. Tiene selectores globales y nombres genéricos; úsala como referencia, no la importes junto con el tema en la app existente.

## Integración
1. Copiá ei-theme.css a src/styles/ei-theme.css.
2. En src/index.css (o el CSS global existente), mantené los imports actuales y agregá `@import "./styles/ei-theme.css";` junto a ellos, después de Tailwind. Todos los @import deben estar antes de reglas normales.
3. Revisá el :root y el @theme inline actuales: reemplazá tokens duplicados con los de EI, porque una definición posterior puede ganar en la cascada. Conservá las variables ajenas al tema, reglas de accesibilidad, animaciones y cualquier .dark propio. Este tema está diseñado para modo claro.
4. Si Geist Variable no se carga todavía, importá `@fontsource-variable/geist` desde main.tsx.
5. Usa las clases EI de forma gradual. No cambies lógica, estado, APIs, rutas ni componentes de formularios sin necesidad.

Ejemplos:
    <main className="ei-page bg-background text-foreground">
      <h1 className="ei-page-title">Dashboard docente</h1>
      <div className="ei-metrics-grid mt-6">
        <Card className="ei-card">128 alumnos</Card>
      </div>
      <Button className="ei-control">Crear examen</Button>
      <Badge className="bg-ei-success-soft text-ei-success-soft-foreground">Aprobado</Badge>
      <Button className="ei-control bg-ei-lime text-ei-lime-foreground shadow-ei-lime hover:bg-ei-lime/90">Comenzar</Button>
    </main>

    <div className="ei-exam-grid">
      <section className="ei-card">
        <h2 className="ei-question-title">Pregunta</h2>
        <button type="button" className="ei-option" aria-pressed={selected}>Respuesta A</button>
      </section>
      <aside className="ei-card">Mapa del examen</aside>
    </div>

## Handoff para Claude Code / Claude Design
Adjuntá los dos CSS y capturas de cada pantalla de la maqueta si es posible. Usá esta instrucción:

> Adaptá el diseño visual de mi aplicación EI existente (React 19, Tailwind 4, shadcn/Base UI y Geist Variable) a los archivos adjuntos. Usa ei-theme.css para los tokens y ei-maqueta-original.css como referencia exacta de composición, espaciados y estados; no importes el CSS original directo porque sus selectores son genéricos. Antes de modificar el código, inspeccioná index.css, componentes UI, layouts, rutas y dependencias. Conservá lógica de negocio, APIs, estado, formularios, permisos, temporizador, validación, notas y datos. No recrees la app ni instales dependencias innecesarias. Aplicá cambios graduales a navegación, dashboard docente, banco de preguntas, armado de examen, dashboard alumno, wizard, resultados y ranking. Usá índigo como acción principal, lima únicamente para logros/progreso y acciones destacadas, y estados con texto además del color. Verificá desktop, tablet y mobile; comprobá navegación y flujo de examen usando las pruebas existentes. Reportá archivos modificados y cambios visuales.

## Notas
La maqueta original es HTML/CSS/JS estática. El tema es una adaptación de sus estilos para Tailwind 4, no una conversión automática de todos sus componentes a React. No se ha probado contra tu repositorio. Los tamaños responsive y las clases de componentes se aplican donde se usen explícitamente.
