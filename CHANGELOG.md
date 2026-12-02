# Changelog

Formato: [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versões experimentais vivem na branch `v0.4.2-match-engine`.

## [Não lançado] — 2026-12-02
### Adicionado
- Tela **Patrocínios e evolução**: reputação do clube, três cotas (master, camisa, parceiro), propostas, pagamento semanal, bônus por vitória e por título. Marcas fictícias.
- Evolução semanal dos jogadores pela idade real (data de nascimento da base), potencial simulado, tempo de jogo, foco de treino, moral e perda de ritmo no banco. Gráfico das últimas semanas.
- Teste completo de Fearless BO5 e teste de evolução e patrocínios.
- Ponto de extensão `window.NEXUS_VIEWS` para telas de novos módulos.
- Documentação permanente: `CLAUDE.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `FEATURE-COMPARISON.md`, `TEST-REPORT.md`, `SUPPORT.md`, `SECURITY.md`, `DEPLOYMENT.md`, `DISASTER-RECOVERY.md`.

### Corrigido
- Fearless na base demo travava no segundo jogo; agora o interruptor explica por que está indisponível.
- Treino de mecânica levava o elenco inteiro a 99 em meia temporada.
- Texto do interruptor Fearless agora descreve o comportamento real (série nos playoffs; ciclos de 3 jogos na fase regular).

### Segurança
- `referencias/` adicionada ao `.gitignore`.

## [0.4.2-exp] — 2026-12-01
- Playoffs regionais BO3/BO5, mercado de IA na virada da temporada, regressão integrada de partidas e saves, planejador de draft por busca em feixe, importação incremental da Leaguepedia. Detalhes em `MOTOR-0.4.2.md` e no histórico do git.
