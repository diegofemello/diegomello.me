---
titulo: 'harness-claude: erro recorrente vira trava de máquina'
resumo: 'Template aberto, com licença MIT, de harness de agentes para o Claude Code: hooks que barram o proibido, skills, subagentes e portões de evidência.'
capitulo: harness
ficha:
  - rotulo: Papel
    valor: Autor
  - rotulo: Publicado
    valor: 2026, licença MIT
  - rotulo: Pilha
    valor: Node puro, sem dependências
  - rotulo: Código
    valor: diegofemello/harness-claude
    href: https://github.com/diegofemello/harness-claude
---

O harness-claude é um conjunto de regras, hooks, skills e subagentes que faz um agente de código trabalhar num projeto grande sem repetir os mesmos erros. É a versão genérica do workflow com que mantenho o [Bit](/bit), publicada como template aberto, com licença MIT. Nada nele depende do domínio do Bit: basta copiar a pasta `.claude/` e o `AGENTS.md` para outro projeto e ajustar as regras.

O Bit nasceu escrito à mão. Os agentes entraram depois, quando o projeto já tinha quatro serviços e um dev só, e era preciso continuar evoluindo sem perder qualidade.

## O problema

Um agente de código erra de forma previsível. Commita o que não devia, roda a suíte inteira e chama isso de portão, diz "testes verdes" sem ter rodado nada, esquece a regra que foi explicada ontem. Escrever a regra no prompt ajuda até o contexto ficar grande. O que segura é a máquina.

## Seis princípios

1. **Erro recorrente vira trava de máquina**: hook, catraca ou lint. Nota na memória não basta.
2. **Toda proibição diz qual trava a aplica**, no mesmo item do guia: `trava: hook bloqueios.mjs`. Se não há como travar, o guia diz `trava: não dá` e o motivo. Uma catraca reprova o guia que esquecer.
3. **"Pronto" só com evidência literal**: a saída do comando colada. A resposta que afirma verde sem ter rodado nada é devolvida pelo hook.
4. **Spec vale com vermelho antes e verde depois.** Verde sozinho prova que o teste roda, não que ele testa a mudança.
5. **Delegar quando compensa.** Subagente relê o contexto e devolve um relatório que a sessão relê. O pequeno se faz direto; vai para subagente o trabalho grande que se divide, a leitura que encheria o contexto e a implementação longa num modelo mais barato. O despacho tem cinco partes, porque o subagente não herda a conversa.
6. **Limite em código, processo enxuto.** Cada regra pesa em toda sessão e aposta no que o modelo não faz sozinho. Tropeço de uma vez não vira regra, e o harness é revisto a cada modelo novo.

## As peças

- **`bloqueios.mjs`**, antes de cada comando: barra o comando proibido antes de ele rodar. As regras ficam num arquivo de configuração à parte.
- **`exige-evidencia.mjs`**, no fim de cada resposta: devolve a resposta que diz "testes verdes" quando nenhum comando rodou na conversa.
- **`correcao-vira-trava.mjs`**, a cada mensagem do dono: quando ela soa como correção ("errou de novo", "já falei"), lembra de corrigir primeiro e, se o erro se repete, de propor a trava. Tropeço de uma vez não vira regra.
- **`pos-edicao.mjs`**, depois de cada arquivo gravado: devolve na mesma rodada o defeito do arquivo, como a quebra de linha CRLF.
- **`check-travas.mjs`**, a catraca: reprova a proibição sem trava ou com uma trava que não existe.
- **Três subagentes**: o explorador localiza, só lendo e em esforço baixo; o executor constrói; o revisor tenta refutar o trabalho do executor e a mudança de risco, em uma rodada, e marca cada achado como confirmado ou plausível.
- **Duas skills**: `spec-vermelho-antes` e `orquestrar-subagentes`.

## Decisões e porquês

**Ler o que o comando executa, não o texto dele.** Um bloqueio por texto vira incômodo rápido: barra a busca por "git add", a mensagem de commit que cita o comando, o comentário. Por isso o hook divide a linha pelos separadores do Bash e do PowerShell, segue `cd`, `git -C`, `bash -c` e `powershell -Command`, e trata texto entre aspas, here-string e heredoc como argumento. `rg "git add"` passa; `git add .` não. Toda regra nova entra junto com o caso que só menciona o comando, e é esse caso que impede o hook de virar ruído.

**Node puro, sem dependência.** Sem pacote para instalar, copiar a pasta basta, em qualquer projeto com Node 22 ou mais novo. O harness vem com os próprios testes, que rodam com o `node --test`.

**O harness também passa pelo vermelho.** Uma regra nova começa como caso na bateria do hook e roda vermelha. Depois a regra entra na configuração e o caso fica verde. Por fim a proibição vai ao `AGENTS.md` com a trava ao lado, e a catraca confere.

**O despacho carrega o contexto.** Subagente não herda a conversa, a memória nem as skills da sessão. Todo despacho de construção tem cinco partes: objetivo com critério de aceite mensurável, território, o que não tocar, skills nomeadas (disparo automático não é garantia) e o contexto que só a sessão principal tem.

**Despacho pequeno, revisão em uma rodada.** Um despacho cobre até uns cinco arquivos, porque o custo cresce com mensagens vezes contexto. Paralelo, só em pastas disjuntas: dois subagentes no mesmo arquivo é corrida. Achado de estilo vai para o relatório, não para outra rodada.

## Quando o modelo cresce, o harness encolhe

Em dezembro de 2026 circulou a tese de que o harness escrito por pessoas passou a limitar os modelos mais novos. Fui às fontes antes de mexer: o guia de auditoria de prompts e o guia de migração da Anthropic, os artigos de Prithvi Rajasekaran e de Lance Martin sobre desenho de harness, e dois estudos, o Freehand, da Microsoft Research, e o de Yong-eun Cho. Elas sustentam uma versão mais estreita da tese. Piora o resultado o processo imposto em prosa: roteiro passo a passo, mandato de delegação, verificação genérica obrigatória e ênfase em caixa alta. O contexto que só o dono sabe e os limites aplicados por código continuam ajudando. E o efeito depende do modelo: no Freehand, um harness mínimo venceu o do fornecedor no Opus 5.5 e perdeu no Sonnet 5.5.

Em 21/12 o harness do Bit e o template passaram por essa auditoria. Saiu o mandato "a sessão principal orquestra, inline só o trivial": o pequeno se faz direto, com o mesmo portão, e subagente fica para o trabalho grande que se divide ou para a implementação longa num modelo mais barato. A frota tinha chegado a 84–89% do custo. O revisor passou a entrar no trabalho do executor e na mudança de risco, não em todo "pronto". O lembrete de correção deixou de transformar todo tropeço em regra nova. Saíram um plugin genérico de processo, que mandava abrir skill "se houver 1% de chance" de ela servir, e o hook que existia só para corrigi-lo. O índice da memória, carregado em toda sessão, caiu de 11,6 mil para 7,3 mil caracteres. A profundidade do raciocínio passou a se regular pelo esforço do modelo, não por texto.

Nenhum portão de código saiu. As mudanças são hipóteses, e a medida é o custo por tarefa concluída, comparando uma mudança de cada vez, com o mesmo modelo e o mesmo esforço. O estudo completo, com as fontes, está no [repositório](https://github.com/diegofemello/harness-claude/blob/main/docs/modelos-de-fronteira.md).

## De onde vem

Quando publiquei o template, o harness do projeto original tinha 11 hooks, 19 skills e 6 subagentes, e o guia apontava 154 travas: 37 hooks, 24 catracas, 2 permissões e 91 regras assumidas por escrito como "não dá", as semânticas, que nenhuma máquina confere. A bateria do hook de bloqueios de lá tinha 570 casos, cada um nascido de um erro que aconteceu de verdade. Depois da revisão de 21/12, o guia aponta 158 travas: 40 hooks, 24 catracas, 2 permissões e 92 "não dá". Saiu processo em prosa, não portão.

## O que aprendi

Regra escrita no prompt é pedido. O que muda o comportamento do agente é a máquina barrando, e a prova de que uma trava funciona é a mesma de qualquer teste: vermelho antes, verde depois.

O agente afirma "verde" do mesmo jeito quando rodou o teste e quando não rodou. Por isso a evidência é a saída do comando colada, e o hook confronta o que a resposta afirma com o que foi executado na conversa: afirmou verde sem nenhum comando, a resposta volta.

Todo componente do harness é uma aposta sobre o que o modelo ainda não faz sozinho, e a aposta envelhece a cada modelo. Limite em código continua valendo. Processo escrito em prosa precisa ser revisto, e às vezes o melhor ajuste é apagar.
