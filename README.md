# Tétis · endereço anterior

O site passou para [tetisapp.github.io](https://tetisapp.github.io/). Faça as próximas alterações no [repositório principal](https://github.com/tetisapp/tetisapp.github.io). Esta cópia preserva os links antigos, inclusive idioma, campanha e seção.

[Aprenda idiomas ouvindo histórias](https://tetisapp.github.io/)

Página estática em português para a lista de espera da Tétis. O GitHub Pages publica a raiz da branch `main`. HTML, CSS, módulos JavaScript e fontes locais dispensam compilação.

## Testes

Com Node.js 22, rode `npm test`. Para conferir a interface, sirva a raiz por HTTP em localhost. Nesse ambiente, o cadastro é simulado e os eventos ficam desativados. Acrescente `?simular=falha` para testar a alternativa por e-mail.

## Campanhas

Exemplo de endereço para uma campanha de lançamento no Instagram

```text
https://tetisapp.github.io/?utm_source=instagram&utm_medium=paid_social&utm_campaign=lancamento&utm_content=video_01
```

Em produção, acompanhe o evento `lista_espera_entrou` no PostHog. Conte pessoas únicas para evitar duplicidade. O perfil registra o e-mail, o idioma de interesse e a primeira origem. O evento `lp_formulario_erro` distingue um endereço inválido de uma falha de envio. Pedidos enviados pelo link de e-mail chegam separadamente.

Para mostrar a experiência em um idioma específico, combine `?idioma=ingles` com os parâmetros de campanha. Os valores aceitos são `ingles`, `italiano`, `espanhol` e `frances`. A pessoa pode trocar de idioma a qualquer momento. Sem escolha, a amostra começa em italiano e o cadastro fica sem preferência.

Abaixo de 960 px, a demonstração tem quatro frases com tradução e leitura pela voz do dispositivo, quando disponível. O áudio só começa por ação de quem está lendo. O evento `lp_idioma_escolhido` registra a escolha nos botões da demonstração.

## Recursos

As fontes Fraunces e Lexend estão em `assets/fonts/` com suas licenças. A prévia de compartilhamento usa `assets/img/og.jpg`, gerada a partir de `tools/og.html` em 1200 × 630.
