# Chronicles of Ki — estrutura de pastas

Projeto separado em pastas para facilitar manutenção. O `index.html` agora é só o
esqueleto (telas HTML) + links para CSS/JS. Todo o conteúdo original foi fatiado
sem alteração de lógica — mesmos nomes de funções, mesmas classes.

## Onde fica o quê

```
index.html              esqueleto: 5 telas (menu, create, loadout, explore-menu, explore-run)
main.pjs                listas Perchance (raças, auras, fases, eventos, itens, mestres, inimigos)
src/css/01-base.css     variáveis, body, .screen, .panel, .btn, .topbar, genéricos
src/css/02-creation.css tela de criação + retrato + customização visual por botões
src/css/03-loadout.css  resumo da ficha + slots de técnicas/transformações + milestone
src/css/04-explore.css  menu de fases + HUD da party + inventário + sala atual
src/css/05-combat.css   combate por turnos (cards de inimigo, controles, log)
src/css/06-rooms.css    salas de item / mestre + controle de teste de nível do inimigo
src/js/00-config.js     SAVE_KEY, LEVELS_PER_NEW_TECH, MAX_ENEMY_PARTY_SIZE
src/js/10-data-world.js ITEMS_DB, MENTORS_DB, ENEMIES_DB, EXPLORE_STAGES, exploreRun + resolvers
src/js/11-data-skills.js TECHNIQUES_DB, TRANSFORMATIONS_DB, RACE_CONFIG, AURA_COLORS, state
src/js/20-explore.js    menu de exploração + rolagem de salas + enterRoom
src/js/21-combat.js     motor de combate por turnos + renderCombatRoom
src/js/22-room-item.js  interação da sala de itens
src/js/23-room-mentor.js interação da sala de mestres (aprender técnicas/transformações)
src/js/24-inventory.js  inventário universal (3 slots) + HUD da party
src/js/25-room-ally.js  interação da sala de aliados (recrutamento, troca e teste de nível)
src/js/30-creation.js   criação de personagem (stats, retrato, preview, level up teste)
src/js/31-loadout.js    loadout (confirmCharacter, renderLoadoutScreen, slots, milestone)
src/js/90-boot.js       inicialização (populateSelects, estado inicial, checkSavedButton)
```

## Ordem de carregamento (importante!)

Os `<script src="...">` no final do `index.html` carregam em ordem clássica
(não são modules), então todos compartilham o escopo global — igual a antes,
quando era um único `<script>`. Não mude a ordem sem checar dependências:

1. `00-config` → 2. `10-data-world` → 3. `11-data-skills` → 4. `20-explore` →
5. `21-combat` → 6. `22-room-item` → 7. `23-room-mentor` → 8. `24-inventory` →
9. `25-room-ally` → 10. `30-creation` → 11. `31-loadout` → 12. `90-boot`

`calculateDerivedStats` (30-creation) é usada por `buildEnemyInstance` (10-data-world)
só em runtime, então a ordem atual funciona. Se mover funções, mantenha chamadas
só dentro de funções/eventos, nunca no topo do arquivo.

## Como adicionar coisa nova

- CSS novo de uma tela → edite o arquivo da tela (ex. combate → `05-combat.css`).
- Nova técnica/transformação → `11-data-skills.js`.
- Novo item/inimigo/mestre/fase → `10-data-world.js` + listas no `main.pjs`.
- Nova regra de sala/combate → `20-explore.js` / `21-combat.js`.
- Novo campo visual de raça → `RACE_CONFIG` em `11-data-skills.js` + render em `30-creation.js`.
- Arquivo JS novo → crie em `src/js/` e adicione o `<script src="...">` no `index.html`
  na posição correta (antes do `90-boot.js`).

## Notas Perchance

- `src/` embarca no gerador ao salvar (público, conta quota). `scratch/` é temporário.
- Referencie sempre por caminho relativo: `src/css/...`, `src/js/...`.
- `main.pjs` continua único — listas Perchance não podem ser fatiadas em vários arquivos.
- Preview carrega `src/` via service worker; se der "Load failed" com service worker
  indisponível (ex. webview do app Google no iOS), salve ou abra num navegador real.
