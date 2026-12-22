# NetCable — mapa e monitoramento de rede self-hosted

![Status](https://img.shields.io/badge/status-beta-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Docker](https://img.shields.io/badge/docker-amd64%20%7C%20arm64-2496ED)

[English](README.md) · **Português**
<img width="1920" alt="NetCable" src="https://github.com/user-attachments/assets/91e328d3-c12c-4d81-887d-38ea06ef9e4c" />
<img width="1920" alt="Vista de rack do NetCable: frente e traseira com patch cords, inventário e inspetor" src="docs/screenshots/rack-view.png" />
<img width="1080" alt="Mapa do NetCable" src="https://github.com/user-attachments/assets/792717d9-2239-4b9a-9959-fdead1927bb7" />

O NetCable é uma ferramenta open source e self-hosted para **desenhar a sua rede e ficar de olho nela**.
Arraste equipamentos para o mapa, monte racks com cara de equipamento real, ligue cabos porta a porta,
e o NetCable monitora tudo em segundo plano e avisa (e-mail, Telegram, webhook) quando algo cai.

Roda em **um único container Docker** em qualquer lugar: mini PC, VM, NAS, Raspberry Pi.

> ⚠️ Beta: em desenvolvimento ativo. Feedbacks e issues são muito bem-vindos.

## Funcionalidades

- 📡 **Descoberta da rede** — varre uma faixa (ex.: `192.168.1.0/24`), mostra quem respondeu com nome, portas abertas e tipo sugerido, e adiciona ao mapa num clique.
- 🗺️ **Mapa visual** — arrastar e soltar, cabos com rótulo, busca (`Ctrl+K`) e destaque ao passar o mouse.
- 🧭 **Atalhos entre mapas** — monte um mapa geral (matriz → filiais → datacenter); cada atalho mostra ao vivo quantos equipamentos estão online/offline no mapa dele, fica vermelho quando algo cai lá e abre com duplo clique.
- 🗄️ **Racks realistas** — de 4U a 48U; switches, servidores, NAS, patch panels, nobreaks… encaixando por U. Ao diminuir o rack, os equipamentos montados acompanham.
- 🖥️ **Servidores torre em bandejas** — monte uma bandeja e coloque gabinetes torre sobre ela (ex.: dois Dell T610 lado a lado); arraste-os para os lados, e mover a bandeja leva os servidores junto.
- 🧰 **Vista de rack** — um rack por vez, frente e traseira lado a lado, os cabos desenhados entre as portas reais (pendurados ou organizados), inventário, inspetor com todas as portas e log de eventos.
- 🧊 **Sala 3D (opcional)** — os racks do mapa numa sala em 3D, com equipamentos, cabos e status ao vivo; pode ser desligada por navegador.
- 📝 **Observações por equipamento** — anotações livres que só aparecem ao editar o equipamento (nunca nas páginas públicas).
- 🧩 **Biblioteca de modelos** — cadastre seus equipamentos reais (ex.: “4 RJ45 + 2 SFP, 1U”) e a frente é desenhada com essas portas, ou envie fotos da frente e da traseira reais.
- 🔌 **Cabos porta a porta** — porta 12 do switch → eth3 do firewall; portas em uso ficam marcadas.
- 🧲 **Cabos pelo LLDP/CDP** — pergunta aos switches em SNMPv3 quem está ligado em cada porta e adiciona os cabos (porta a porta) num clique.
- 📡 **Monitoramento no servidor** — TCP (80/443/22) + ICMP em paralelo, SNMPv3 ou HTTP(S); funciona sem navegador aberto.
- 🔒 **Monitor HTTP(S) e de certificado** — verifica um site, API ou painel web (código de resposta, tempo, texto na página) e avisa antes de o certificado TLS vencer.
- 🚨 **Alertas** — e-mail, Discord, ntfy, Telegram e webhook na queda e na volta, agrupados, com liga/desliga por equipamento.
- 🧠 **Alertas inteligentes** — defina o uplink de cada equipamento (ou calcule pelos cabos): quando um switch cai chega **um** alerta com a lista do que está atrás dele, e esses equipamentos ficam âmbar (*inalcançáveis*) no mapa. **Janelas de manutenção** silenciam um equipamento ou o mapa inteiro agora, num horário agendado ou toda semana.
- 👀 **Reconhecer alerta** — clique em *Estou vendo* num equipamento caído: a equipe fica sabendo quem está cuidando, e os lembretes opcionais ("ainda offline há 1 h") param.
- 📣 **Escalonamento** — se ninguém reconhecer uma queda em N minutos, o NetCable avisa outras pessoas (coordenador, plantão) por e-mail, Telegram ou ntfy.
- 🌡️ **Métricas SNMP** — CPU, memória, temperatura, uptime e link/tráfego por porta dos equipamentos em SNMPv3, com gráficos, LEDs reais das portas no rack e alertas de temperatura/CPU.
- 📊 **Disponibilidade e latência** — uptime %, quedas, gráfico de latência (24 h / 7 d / 30 d), relatório diário por e-mail e **relatório de SLA em CSV** (7 / 30 / 90 dias).
- 📈 **`/metrics` para Prometheus** — status, latência, métricas SNMP e validade dos certificados para o Grafana.
- 🕵️ **Log de auditoria** — quem entrou, mexeu em usuários, salvou ou excluiu mapas, compartilhou links ou alterou configurações, e quando.
- 👥 **Equipe com papéis** — Administrador, Editor e Visualizador (ótimo para a TV do NOC).
- 🔐 **Verificação em duas etapas** — código de 6 dígitos de um app autenticador (opcional), com códigos de recuperação de uso único.
- 🏢 **Login da empresa (LDAP / Active Directory)** — as pessoas entram com a conta da empresa; o papel vem dos grupos do diretório.
- 📺 **Link público e modo TV** — somente leitura, atualização automática, tela cheia e link revogável.
- 🟢 **Página de status pública** — uma página simples para clientes ou para a equipe: status de cada serviço e barras de disponibilidade de 90 dias, **incidentes** com as atualizações e as manutenções programadas. Sem IPs nem o desenho da rede.
- 💾 **Backups** — `.zip` diário (todos os mapas + catálogo de modelos + banco completo) numa pasta à sua escolha; exportar/importar mapas em JSON.
- 🌐 **English / Português** — por usuário; vale também para e-mails e mensagens de erro.

## Instalação rápida (Docker)

```yaml
# docker-compose.yml
services:
  netcable:
    image: ghcr.io/joao-monticelli/netcable:latest
    container_name: netcable
    restart: unless-stopped
    ports:
      - "8080:8080"
    volumes:
      - ./data:/app/data      # banco, chave secreta e backups
    environment:
      - TZ=America/Sao_Paulo
```

```bash
docker compose up -d
```

Acesse `http://IP-DO-SERVIDOR:8080`. No primeiro acesso o NetCable pede para **criar a conta de administrador** —
não há senha padrão. A chave secreta é gerada automaticamente na pasta de dados.
Enquanto essa conta não existe, quem abrir a página primeiro vira administrador: crie-a logo depois de subir o
container (ou defina `ADMIN_USER` / `ADMIN_PASSWORD`). Veja [Rodando em produção](#rodando-em-produção).

Imagens para **amd64** e **arm64** (Raspberry Pi 4/5). Para atualizar de forma controlada, fixe uma versão:
`ghcr.io/joao-monticelli/netcable:1.4.0`.

**TrueNAS SCALE:** Apps → Discover Apps → Custom App → *Install via YAML* e cole o [`install/trueNAS.yml`](install/trueNAS.yml)
(ajuste o caminho do pool). Passo a passo no [INSTALL.md](INSTALL.md).

## Configuração

Tudo é opcional. E-mail (SMTP), usuários, backup e idioma ficam na interface (menu ⚙️). As variáveis de
ambiente estão na tabela do [README em inglês](README.md#configuration) e comentadas no `docker-compose.yml`.

## Rodando em produção

- **Crie a conta de administrador na hora** (ou defina `ADMIN_USER` / `ADMIN_PASSWORD`): até ela existir, a tela de primeiro acesso fica aberta para quem chegar na página.
- **Use HTTPS.** O container serve HTTP puro; coloque um proxy reverso na frente (Caddy, Nginx Proxy Manager, Traefik)
  e não exponha a porta 8080 para a internet. Defina `FORWARDED_ALLOW_IPS` com o endereço do proxy (ou `*` se só o proxy alcança o container);
  senão todo login parece vir do proxy e o limite de tentativas por IP vale para todo mundo ao mesmo tempo.
- **Guarde uma cópia do `data/secret.key`** separada dos backups (veja [Backup e restauração](#backup-e-restauração)).
- **Fixe uma versão** (`ghcr.io/joao-monticelli/netcable:1.4.0`) e atualize quando quiser.
- **Ative o 2FA** nas contas de administrador (Meu perfil).
- O login dura `SESSION_HOURS` (24 h). Trocar a senha encerra as outras sessões do usuário; o mesmo vale quando o admin
  redefine a senha, desativa a conta ou remove o 2FA dela.
- `/api/health` responde só `status`, `api` e `version`; o diagnóstico completo (caminho do banco, monitor, canais de alerta)
  fica em `/api/health/details`, para usuários logados (⚙️ → Diagnóstico).
- Limite de login: 5 erros por usuário e `LOGIN_MAX_FAILURES_IP` (20) por IP em 5 minutos.

## Vista de rack e sala 3D

O cabeçalho do editor alterna entre três vistas do mesmo mapa: **Mapa**, **Racks** e **3D**.

<img width="49%" alt="Sala 3D do NetCable com dois racks e um carrinho" src="docs/screenshots/3d-room.png" /> <img width="49%" alt="Close-up 3D de um rack com patch cords" src="docs/screenshots/3d-close-up.png" />

- **Racks**: abas com os racks do mapa; frente e traseira lado a lado (ou só uma delas); os cabos desenhados entre as portas
  reais, *Pendurados* ou *Organizados* (pelos organizadores laterais), com cor pelo estado do link ou pelo tipo (fibra/cobre).
  Os equipamentos ligados de fora do rack (um PC, um access point, outro rack) aparecem ao lado, com seus cabos. Clique num
  equipamento, numa porta ou num cabo para vê-lo no **inspetor** (estado, IP, métricas SNMP, todas as portas e o que está
  ligado em cada uma) e editá-lo. Embaixo, o **log de eventos** mostra as mudanças de status do histórico e as vistas ao vivo.
- **3D**: os racks enfileirados numa sala, os equipamentos com a frente real, os patch cords, os cabos entre racks por cima
  e os equipamentos de fora do rack num carrinho. Arraste para girar, roda do mouse para zoom, botão direito para mover;
  clique para o inspetor, duplo clique para ir até o equipamento. Equipamentos offline piscam em vermelho.

### Fotos dos equipamentos reais

Em ⚙️ → *Modelos de equipamento*, cada modelo pode ter uma **foto da frente** e uma **foto da traseira** (PNG, JPEG ou WebP):
escolha o arquivo, solte-o no campo, ou clique no campo e cole (Ctrl+V) uma imagem copiada de outro programa. As imagens são
reduzidas no navegador antes do envio (cerca de 1600 px de largura, menos de 450 KB); recortes com fundo transparente
continuam transparentes.

Na foto da frente, **arraste uma caixa sobre o bloco de portas**: as portas do modelo são distribuídas dentro dela (o número de
fileiras segue o formato da caixa), e os cabos se ligam onde ficam as portas reais. Sem caixa, vale uma área padrão à direita.

As fotos substituem o desenho em todo lugar onde o equipamento está montado num rack: no **mapa** (as portas continuam
recebendo cabos), na **vista de rack** (frente e traseira) e na **sala 3D** (texturas da frente e do fundo). O botão **Fotos**
na vista de rack e na sala 3D volta ao desenho em todas as vistas de uma vez (lembrado por navegador); ele só aparece quando
algum modelo tem foto.

Cada foto é guardada uma vez só e servida em `/api/fotos/<sha256 da imagem>` com cache permanente, então um mapa na TV
(atualizado a cada 10 s) baixa a foto uma única vez. Esse endereço funciona sem login, como o link público do mapa: não dá
para adivinhá-lo sem ter a própria imagem. A exportação de mapas e os backups levam as fotos dentro do arquivo.

### Servidores torre numa bandeja

Nem todo servidor é parafusado nos trilhos: um gabinete torre como o **Dell T610** fica em cima de uma **bandeja** (uma chapa
parafusada no rack como um equipamento de gaveta). O NetCable desenha do mesmo jeito:

1. Adicione ao rack um equipamento do tipo **Bandeja** (1U por padrão). O espaço livre acima dela aparece marcado no mapa
   (*20U sobre a bandeja*) enquanto você edita.
2. Em ⚙️ → *Modelos de equipamento*, crie a torre com **Formato: Torre / gabinete** e escolha a **altura em U** que ela ocupa
   em pé (uns 10U para um T610) e a **largura no rack**: inteira, metade (2 lado a lado), um terço ou um quarto.
3. Adicione os servidores com esse modelo: a lista de posições mostra primeiro os lugares **sobre a bandeja**
   (*U4–U13 · à esquerda · sobre Bandeja 1*). No mapa, arraste a torre **para os lados**; ela encosta nas laterais do rack e
   na vizinha, e cai sobre a bandeja quando solta perto dela.

Arrastar a bandeja leva junto as torres que estão sobre ela (se todas couberem no lugar novo). Dois equipamentos podem dividir
o mesmo U desde que não se sobreponham na largura; o servidor confere isso a cada gravação. Na vista de rack a traseira é
espelhada (a torre da esquerda na frente fica à direita atrás), e a sala 3D mostra a bandeja e os gabinetes com a
profundidade. A opção de *largura* serve também para equipamentos de rack que ocupam só metade, como um roteador pequeno numa
bandeja.

A vista 3D roda no **navegador** (WebGL), não no servidor: não pesa nada no contêiner do NetCable. O three.js só é baixado
quando alguém abre a vista 3D, ela some quando o navegador não tem WebGL e pode ser desligada por navegador em
⚙️ → *Desligar a vista 3D*. As *Sombras* podem ser desligadas em computadores mais fracos.

## Redes grandes: atalhos entre mapas

Divida uma rede grande em vários mapas (um por site, andar ou sala) e crie um **mapa geral** com atalhos:
**Adicionar → tipo "Atalho para outro mapa"** e escolha o mapa de destino. O atalho mostra quantos equipamentos estão online/offline lá,
fica vermelho quando algo cai e abre o mapa com **duplo clique** (ou um clique no modo visualização). Atalhos podem ter cabos como qualquer
equipamento (ex.: o link WAN entre dois sites) e vão nos backups/exportações (religados pelo nome do mapa ao importar).

## Descoberta da rede

No editor, clique no botão 📡 (radar), informe a faixa (`192.168.1.0/24`, `10.0.0.10-10.0.0.60` ou um IP) e clique em **Varrer**.
O servidor do NetCable pinga cada endereço e testa portas comuns (SSH, HTTP/S, SMB, RDP, DNS, impressoras, câmeras, Proxmox, Synology)
e lista quem respondeu, com o nome DNS reverso e um tipo sugerido (pelas portas abertas e por pistas no nome, como
`printer`, `cam`, `sw-`, `ap-`, `nas`; celulares, VoIP, IoT ou qualquer coisa sem evidência aparecem como **Outro**). O que já está em algum mapa aparece marcado e desmarcado.
Escolha, ajuste nomes/tipos, clique em **Adicionar ao mapa** e salve.

- Só faixas privadas (10/8, 172.16/12, 192.168/16, 100.64/10) de até 1024 endereços. `DISCOVERY_ALLOW_PUBLIC=1` libera faixas públicas (laboratório).
- No Docker, a rede bridge padrão alcança a LAN, então a varredura funciona. O **endereço MAC** só aparece com a rede do host,
  porque no modo bridge o container não enxerga a tabela ARP da sua LAN. Para ativar, troque `ports:` por `network_mode: host`
  e, se a porta 8080 já estiver ocupada no servidor, defina `PORT` (ex.: `PORT=3080` no TrueNAS):

  ```yaml
  services:
    netcable:
      image: ghcr.io/joao-monticelli/netcable:latest
      network_mode: host        # no lugar de ports:
      environment:
        - PORT=3080             # o NetCable escuta aqui: http://IP-DO-SERVIDOR:3080
  ```
- Editores e admins podem varrer; visualizadores não.

### Cabos pelo LLDP/CDP

Switches que falam **LLDP** (a maioria das marcas) ou **CDP** (Cisco e outros) sabem quem está ligado em cada porta. No editor,
⚙️ → **Descobrir cabos (LLDP/CDP)** pergunta a cada equipamento do mapa monitorado por **SNMPv3** quem são os vizinhos e lista:

- **Cabos encontrados** entre equipamentos do mapa, com a porta de cada lado (*Switch core (ge-0/0/1) ↔ Firewall (port1)*).
  Um cabo visto pelas duas pontas aparece uma vez só; cabos que já existem aparecem como *já ligado*.
- **Vizinhos que não estão no mapa** (nome, IP, plataforma e a porta onde foram vistos), que você pode adicionar como equipamentos.

Os vizinhos são ligados aos equipamentos pelo IP de gerência e depois pelo nome (`sw-core.empresa.local` casa com um equipamento
chamado *SW Core*). Marque o que quiser e clique em **Adicionar ao mapa**: quando o equipamento está num rack e o nome da porta
bate com uma das portas dele (`ge-0/0/3`, `GigabitEthernet1/0/3`, `port3`), o cabo vai nessa porta; senão é desenhado de lado a
lado com os nomes das portas no rótulo. Salve o mapa para manter. Usa as credenciais SNMPv3 já salvas em cada equipamento.

## Métricas SNMP

Para equipamentos monitorados por **SNMPv3**, o NetCable coleta a cada minuto (`SNMP_METRICS_INTERVAL`):
CPU (HOST-RESOURCES, Cisco, UCD), memória (hrStorage, UCD, Cisco), temperatura (ENTITY-SENSOR, lm-sensors, MikroTik, Cisco — o maior sensor)
e as portas pela IF-MIB (nome, descrição, link, velocidade, tráfego em contadores de 64 bits e erros).

- No mapa: temperatura e CPU ao lado do equipamento; no rack, **a porta N acende com o link real da N-ª interface física** (RJ45 primeiro, depois SFP), e o tooltip mostra nome, descrição, velocidade e tráfego.
- **Ver métricas** no equipamento (ou clique nele no modo visualização) abre os gráficos (1 h / 24 h / 7 dias, também em tabela) e a tabela de portas.
- **Alertas:** ⚙️ → Canais de alerta → *Limites de temperatura e CPU* (padrão 75 °C e 95%; `0` desativa). Alerta após 3 leituras seguidas acima do limite e avisa de novo quando normalizar. A manutenção também silencia.
- O **contexto** SNMPv3 é opcional (alguns equipamentos usam um por VRF/instância).
- Testado contra um agente SNMPv3 simulado (snmpsim) no CI; se alguma métrica aparecer como "—" no seu equipamento, abra uma issue com o modelo.

## Alertas inteligentes

- **Uplink (depende de):** abra um equipamento e escolha de qual ele depende (ex.: o switch onde está ligado).
  Mais rápido: abra o gateway/firewall e clique em **Usar como raiz e calcular uplinks pelos cabos** — o NetCable percorre os cabos e preenche todos. Salve o mapa.
- Quando um uplink cai, os equipamentos atrás dele ficam **âmbar (inalcançáveis)**, não geram alerta próprio e aparecem listados no alerta do uplink
  (*"Switch core OFFLINE — 12 equipamentos atrás dele inalcançáveis: …"*). Na volta, um único alerta de recuperação também os lista.
- **Manutenção:** o 🔧 na barra silencia o mapa inteiro por 1–24 h; dentro de um equipamento dá para silenciar só ele.
  O monitoramento e o histórico continuam; quem caiu durante a manutenção não manda "voltou" depois.
- **Agenda de manutenção:** 🔧 → **Agendar / agenda…** marca uma janela para depois (ex.: sábado 22:00 → 02:00) ou **toda semana**
  (ex.: todo domingo às 02:00 por 2 h, no fuso do sistema), para o mapa inteiro ou um equipamento. *Encerrar manutenção* durante
  uma janela semanal pula só aquela ocorrência.
- **Reconhecer (*Estou vendo*):** abra um equipamento offline e clique em **Estou vendo** (com uma nota, se quiser). Os canais recebem
  *"👀 ana reconheceu o alerta e está cuidando"*, o mapa mostra 👁 no equipamento e o reconhecimento some sozinho quando ele volta
  (o alerta de recuperação diz quem estava cuidando).
- **Lembretes:** ⚙️ → **Canais de alerta** → *Lembrete de equipamento que continua offline* repete o alerta a cada 15 min … 4 h enquanto
  o equipamento continua fora e ninguém reconheceu (desligado por padrão). Manutenção e uplink valem também para os lembretes.
- **Escalonamento:** ⚙️ → **Canais de alerta** → *Escalonamento*: quando um equipamento fica offline por 15 min … 8 h e ninguém
  clicou em *Estou vendo*, o NetCable manda **um** *"🚨 Alerta escalado"* por queda para outras pessoas: e-mails, um chat do
  Telegram (o mesmo bot do canal principal) e/ou um tópico ntfy. Vem desligado; manutenção e uplink valem também.
- **Canais:** ⚙️ → **Canais de alerta** (admin) para Discord, ntfy (notificação no celular), Telegram e webhook JSON, cada um com botão *Testar*. Tokens e URLs ficam cifrados.
  Também dá para usar variáveis de ambiente (`DISCORD_WEBHOOK_URL`, `NTFY_URL`, `NTFY_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `ALERT_WEBHOOK_URL`); o que for definido na interface tem prioridade.

## Monitor HTTP(S) e de certificado

Escolha **HTTP(S): site, API ou painel web** como método de monitoramento do equipamento:

- **URL** — ex.: `https://intranet.local/health`. Vazio usa `http://<IP do equipamento>/`.
- **Código esperado** — vazio aceita qualquer 2xx/3xx; informe `200`, `401`… para exigir um código.
- **Texto na página** — opcional; sem o texto o equipamento fica offline (pega páginas de erro que respondem "200 OK").
- **Validar o certificado** — desligue para equipamentos com certificado autoassinado (impressoras, NAS, firewalls).
- **Aviso de certificado** — alerta quando faltarem N dias ou menos para vencer (padrão 14; `0` desliga).
  O certificado é lido mesmo quando é autoassinado, então o aviso vale também para equipamentos internos.
  Chega um alerta quando está perto de vencer (ou venceu) e outro quando é renovado; a manutenção silencia.

O mapa mostra os dias restantes (🔒 `12d`, âmbar com 14 dias ou menos, vermelho se vencido) e o erro HTTP quando a verificação falha.

## Relatório de SLA, auditoria e Prometheus

- **Relatório de SLA:** ⚙️ → **Histórico** → *Disponibilidade* → **Exportar SLA (CSV)** de 7, 30 ou 90 dias: disponibilidade %,
  tempo fora do ar (`h:mm:ss` e segundos), quedas e latência média de cada equipamento. Abre direto no Excel/LibreOffice.
  O período é limitado por `HISTORY_RETENTION_DAYS` (padrão 30): aumente se precisar de relatórios de 90 dias.
- **Log de auditoria:** ⚙️ → **Log de auditoria** (admin): logins (inclusive os que falharam ou foram bloqueados), usuários
  criados/alterados/excluídos, mapas criados/renomeados/salvos/excluídos/importados, links públicos, manutenção,
  configurações e backups, com usuário, horário e IP. Senhas e segredos nunca são registrados.
- **Prometheus:** defina `METRICS_TOKEN` e colete `/metrics` com `authorization: { credentials: "seu-token" }`
  (ou `METRICS_PUBLIC=true` para liberar sem token numa rede confiável). Séries e exemplo no [README em inglês](README.md#sla-report-audit-log-and-prometheus).
  O log de auditoria fica guardado por `AUDIT_RETENTION_DAYS` (padrão 365) dias.

## Verificação em duas etapas

Cada usuário ativa em **Meu perfil** → *Verificação em duas etapas*: leia o QR code com qualquer app autenticador
(Google Authenticator, Microsoft Authenticator, Authy, 1Password…), digite o código de 6 dígitos e guarde os 10 códigos de recuperação.
A partir daí o login pede o código depois da senha. Códigos errados contam para o mesmo bloqueio das senhas erradas.

- Perdeu o celular? Entre com um código de recuperação (cada um vale uma vez) e gere novos no perfil.
- Um admin pode remover o 2FA de alguém em ⚙️ → **Usuários** (botão do escudo). Se o único admin ficou trancado para fora:
  `docker compose exec netcable python -m app.redefinir_2fa <usuario>`.
- O segredo fica cifrado com a chave secreta (e é cifrado de novo pelo comando de troca de chave).

## Login com LDAP / Active Directory

⚙️ → **Diretório (LDAP/AD)** (admin) permite entrar com o usuário e a senha da empresa:

1. **Servidor**: `ldaps://dc01.empresa.local` (porta 636) ou `ldap://…` com **STARTTLS**. Com `ldap://` puro a senha passa sem
   cifra pela rede: use só em laboratório. Desligue *Verificar o certificado* só para um diretório de laboratório autoassinado.
2. **Base de busca** (`dc=empresa,dc=local`) e uma **conta de serviço** (bind DN + senha, só leitura basta; vazia para busca
   anônima). A senha fica cifrada.
3. **Filtro de usuário**: o padrão acha `sAMAccountName` (AD), `uid` (OpenLDAP) ou `userPrincipalName`; `{usuario}` é o nome digitado.
4. **Grupos → papéis**: os grupos de administradores, editores e visualizadores (DN completo ou só o nome do grupo). Quem não
   está em nenhum não entra, a não ser que você escolha *Entra como visualizador/editor*. Vale a participação direta (`memberOf`, `member`, `memberUid`).
5. **Testar** com um usuário (e, se quiser, a senha) mostra a conta, os grupos e o papel que ela teria.

A conta no NetCable é criada no primeiro login (marcada **LDAP** em ⚙️ → Usuários) e o papel e o e-mail são atualizados a cada
login. A senha nunca é guardada: o diretório confere toda vez. **As contas locais continuam funcionando** (uma conta local sempre
vence uma conta do diretório com o mesmo nome), então se o diretório cair o admin ainda entra. A verificação em duas etapas
funciona também para quem entra pelo diretório, e o admin ainda pode desativar um usuário do diretório no NetCable.

## Página de status pública

⚙️ → **Página de status pública** → *Ativar* cria um endereço como `http://servidor:8080/status/<token>`, separado do link público
do mapa. Para cada equipamento marcado em **Mostrar na página de status** (ligado por padrão), mostra o nome, o status atual
(operacional / fora do ar / em manutenção) e uma barra por dia com a disponibilidade dos últimos 90 dias, além das manutenções em
andamento ou programadas para os próximos 14 dias (com o motivo). **Não mostra IPs, ids nem o desenho da rede**, atualiza a cada
minuto e pode ganhar um novo endereço ou ser desativada a qualquer momento. Dias além do `HISTORY_RETENTION_DAYS` aparecem como *sem dados*.

**Incidentes:** ⚙️ → **Incidentes** (ou o botão *Incidentes* na janela da página de status) publica o que está acontecendo —
título, impacto (*pequeno*, *parte dos serviços*, *fora do ar*), serviços afetados e uma mensagem — e depois as atualizações
(*Investigando → Causa identificada → Monitorando → Resolvido*). A página mostra a linha do tempo, da mais nova para a mais
antiga, e o aviso do topo acompanha os incidentes abertos. Incidentes resolvidos ficam na página por 7 dias. Editores e admins publicam.

## Trocar a chave secreta

O `data/secret.key` cifra os segredos guardados (senhas SMTP/SNMP, canais de alerta, URLs do monitor HTTP) e assina os logins.
Se ela pode ter vazado, troque:

```bash
docker compose stop netcable
docker compose run --rm netcable python -m app.rotacao_chave
docker compose start netcable
```

Todos os segredos são cifrados de novo com uma chave nova numa única transação; uma cópia do banco e da chave antiga fica em
`data/backups/` (a chave antiga só serve para restaurar backups anteriores). Todo mundo precisa entrar de novo.
Se você define `SECRET_KEY` por variável, rode com `--nova-chave "<valor novo>"` e depois atualize a variável.
Se o banco também vazou, troque as senhas e tokens cadastrados no NetCable: trocar a chave não protege segredos que já vazaram.

## Backup e restauração

- ⚙️ → **Backup** (admin): horário diário, quantos arquivos manter, pasta de destino e botão *Fazer backup agora*.
  No Docker a pasta precisa estar dentro de um volume montado (padrão `/app/data/backups`; monte outro volume para mandar para o seu NAS).
- Cada `.zip` tem o `netcable.db` (tudo: usuários, histórico, configurações), um JSON por mapa e o catálogo de modelos.
- **Recuperar mapas:** na tela de projetos clique em **Importar** e escolha o `.zip` (ou um `.json` de mapa). Importar sempre cria projetos novos; nada é sobrescrito.
- **Recuperar tudo:** pare o container e troque `data/netcable.db` pelo que está dentro do `.zip`.
  Coloque de volta também o `data/secret.key` da mesma instalação.
- **O `secret.key` não vai no `.zip`** (senão quem tivesse um backup conseguiria abrir as senhas guardadas).
  Guarde uma cópia dele num lugar seguro: um banco restaurado sem a chave perde as senhas de SNMP/e-mail/alertas, e
  quem usa 2FA não consegue entrar (um admin pode remover o 2FA dessas pessoas).

Antes de qualquer atualização do banco, uma cópia é salva automaticamente em `data/backups/`.

## Atualizar

```bash
docker compose pull && docker compose up -d
```

Dá para pular várias versões de uma vez (ex.: 1.0 → 1.4): mapas, usuários, histórico e configurações ficam na pasta de
dados, que a imagem nova continua usando. Ao iniciar, o NetCable atualiza o banco sozinho:

1. Se houver algo a mudar, primeiro salva uma cópia do banco, intocada, em `data/backups/pre-migracao-v<N>-<data>.db`.
2. Aplica, em ordem, cada passo de atualização que o banco ainda não recebeu. Cada um roda uma vez só e apenas
   **acrescenta** tabelas e colunas: nada é apagado nem renomeado.
3. Se um passo falhar, o NetCable não inicia e o log diz onde está a cópia. Um passo que parou no meio termina na
   próxima vez que o NetCable iniciar.

Cada versão é testada contra bancos criados pelas próprias versões anteriores (racks, modelos, cabos porta a porta,
senhas SNMP, histórico): depois da atualização todas as linhas precisam estar lá e as senhas antigas precisam continuar
valendo.

**Tags da imagem.** `:latest` é sempre a última **versão lançada**; `:1.4.0` (ou `:1.4`) fica nessa versão até você
trocar; `:edge` acompanha o desenvolvimento e não é para produção.

**Voltar para a versão anterior:** pare o container e rode a tag anterior (ex.: `:1.2.0`). Normalmente ela sobe no banco
já atualizado (ignora as colunas novas). Se não subir, devolva também a cópia: substitua `data/netcable.db` por
`data/backups/pre-migracao-v<N>-<data>.db`. Nesse caso, o que foi feito depois da atualização se perde.

Vindo da instalação antiga com dois containers (`netcable-backend` + `netcable-frontend`)? Troque o compose pela imagem
única acima mantendo a mesma pasta de dados em `/app/data`.

## Desenvolvimento

Veja a seção *Development* do [README em inglês](README.md#development). O que mudou em cada versão está no [CHANGELOG](CHANGELOG.md).

## Licença

MIT
