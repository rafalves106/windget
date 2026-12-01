# Windget

Widget de pomodoro para Windows, preso no topo da tela como um notch. Divide o tempo do dia em tarefas, com foco e descanso dentro de cada uma, e pausa o plano na hora do almoço.

## Recursos

- **Pill recolhido** no topo da tela, com o plano do dia em segmentos (um por tarefa). Expande ao passar o mouse.
- **Tarefas com percentual do tempo total**, foco antes de cada descanso e duração do descanso.
- **Aviso de próxima tarefa**: ao terminar uma tarefa, o widget muda de cor e ícone e informa qual iniciar.
- **Almoço** com horário padrão e ajuste só para o dia (adiantar, atrasar, encurtar, estender). O ajuste não afeta o dia seguinte.
- Ícone na bandeja do Windows para mostrar/ocultar, manter no topo e sair.

## Rodar em desenvolvimento

```bash
npm install
npm start
```

## Testes

```bash
npm test
```

## Gerar o instalador (Windows)

```bash
npm run dist
```

O instalador sai em `dist/Windget-<versão>.exe`. Para iniciar com o Windows, coloque um atalho do `Windget.exe` instalado em `shell:startup`.

## Dependências

Apenas de desenvolvimento, com versões fixas (`electron` e `electron-builder`) e `package-lock.json` versionado. Verifique vulnerabilidades com `npm audit`.

## Variável de ambiente (apenas para testes)

- `WINDGET_SPEED`: multiplica a velocidade do relógio (ex.: `WINDGET_SPEED=60 npm start`).

## Licença

MIT
