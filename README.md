# NetCable — self-hosted network map & monitoring

![Status](https://img.shields.io/badge/status-beta-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Docker](https://img.shields.io/badge/docker-amd64%20%7C%20arm64-2496ED)
![CI](https://github.com/Joao-Monticelli/NetCable-v1/actions/workflows/docker-build.yml/badge.svg)

**English** · [Português](README.pt-BR.md)

<img width="1920" alt="NetCable" src="https://github.com/user-attachments/assets/91e328d3-c12c-4d81-887d-38ea06ef9e4c" />

<img width="1920" alt="NetCable rack view: front and rear with patch cords, inventory and inspector" src="docs/screenshots/rack-view.png" />

NetCable is an open-source, self-hosted tool to **draw your network and keep an eye on it**.
Drag devices onto a canvas, mount them in racks that look like the real thing, cable port to
port, and NetCable pings everything in the background and tells you (email, Telegram, webhook)
when something goes down.

It runs as **one Docker container** on anything: a mini PC, a VM, a NAS, a Raspberry Pi.

> ⚠️ Beta: under active development. Feedback and issues are very welcome.

## Features

- 📡 **Network discovery** — scan a range (e.g. `192.168.1.0/24`), see who answered with hostname, open ports and a suggested type, and add them to the map in one click.
- 🗺️ **Visual map** — drag & drop devices, draw cables, labels, search (`Ctrl+K`) and hover highlighting.
- 🧭 **Shortcuts between maps** — build an overview map (HQ → branches → datacenter); each shortcut shows the live online/offline count of its map, turns red when something is down there and opens it on double-click.
- 🗄️ **Realistic racks** — 4U to 48U racks; switches, servers, NAS, patch panels, UPS… snap to U positions. Shrink a rack and the mounted devices move with it.
- 🖥️ **Tower servers on shelves** — mount a shelf (tray) and stand tower cases on it (e.g. two Dell T610 side by side); drag them left and right, and moving the shelf carries them along.
- 🧰 **Rack view** — one rack at a time, front and rear side by side, patch cords drawn between the real ports (hanging or tidy), an inventory, an inspector with every port and an event log.
- 🧊 **3D room (optional)** — the racks of a map in a 3D room with their devices, cables and live status; turn it off per browser.
- 📝 **Device notes** — free-text notes per device, shown only when editing it (never on public pages).
- 🧩 **Device model library** — register your real gear (e.g. “4× RJ45 + 2× SFP, 1U”) and its front panel is drawn with exactly those ports, or upload photos of its real front and rear.
- 🔌 **Port-to-port cables** — connect switch port 12 to firewall eth3; ports show as in use with tooltips.
- 🧲 **Cables from LLDP/CDP** — ask your SNMPv3 switches who is plugged into each port and add the cables (port to port) in one click.
- 📡 **Server-side monitoring** — TCP (80/443/22) + ICMP in parallel, SNMPv3, or HTTP(S); works with no browser open.
- 🔒 **HTTP(S) & certificate monitor** — check a website, API or web panel (status code, response time, text on the page) and get an alert before its TLS certificate expires.
- 🚨 **Alerts** — email, Discord, ntfy, Telegram and webhook on down/up, grouped per cycle, per-device on/off.
- 🧠 **Smart alerts** — set each device's uplink (or compute them from the cables): when a switch dies you get **one** alert listing what is behind it, and those devices turn amber (*unreachable*) on the map. **Maintenance windows** mute a device or a whole map now, at a scheduled time or every week.
- 👀 **Acknowledge alerts** — click *I'm on it* on a device that is down: the team is told who is handling it, and optional reminders ("still offline after 1 h") stop.
- 📣 **Escalation** — if nobody acknowledges an outage in N minutes, NetCable tells other people (team lead, on-call) by e-mail, Telegram or ntfy.
- 🌡️ **SNMP metrics** — CPU, memory, temperature, uptime and per-port link/traffic for SNMPv3 devices, with charts, real port LEDs on the rack and temperature/CPU alerts.
- 📊 **Uptime & latency** — availability %, outages, latency chart (24 h / 7 d / 30 d), a daily email report and an **SLA report in CSV** (7 / 30 / 90 days).
- 📈 **Prometheus `/metrics`** — device status, latency, SNMP metrics and certificate expiry for Grafana.
- 🕵️ **Audit log** — who logged in, changed users, saved or deleted maps, shared links or changed settings, and when.
- 👥 **Team roles** — Admin, Editor and Viewer (great for a NOC TV).
- 🔐 **Two-factor authentication** — optional 6-digit codes from an authenticator app, with single-use recovery codes.
- 🏢 **Company login (LDAP / Active Directory)** — people log in with their company account; the role comes from directory groups.
- 📺 **Public link & TV mode** — read-only, auto-refreshing, full screen, revocable secret link.
- 🟢 **Public status page** — a simple page for customers or the team: each service's status and 90-day availability bars, **incidents** with their updates, and scheduled maintenance. No IPs or network layout.
- 💾 **Backups** — daily `.zip` (all maps + model catalog + full database) to a folder you choose; export/import single maps as JSON.
- 🌐 **English / Português** — per user; also applies to emails and API errors.

## Quick start (Docker)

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
      - ./data:/app/data      # database, secret key and backups
    environment:
      - TZ=America/New_York
```

```bash
docker compose up -d
```

Open `http://SERVER-IP:8080`. On the first visit NetCable asks you to **create the admin account** —
there are no default passwords. A secret key is generated automatically in the data folder.
Until that account exists, whoever opens the page first becomes the admin: create it right after starting
the container (or set `ADMIN_USER` / `ADMIN_PASSWORD`). See [Running in production](#running-in-production).

Or with plain Docker:

```bash
docker run -d --name netcable -p 8080:8080 -v netcable-data:/app/data --restart unless-stopped ghcr.io/joao-monticelli/netcable:latest
```

Images are published for **amd64** and **arm64** (Raspberry Pi 4/5). Pin a version with
`ghcr.io/joao-monticelli/netcable:1.4.0` if you prefer controlled upgrades.

### TrueNAS SCALE

Apps → Discover Apps → Custom App → *Install via YAML* and paste [`install/trueNAS.yml`](install/trueNAS.yml)
(change the pool path). Details in [INSTALL.md](INSTALL.md).

## Configuration

Everything is optional. Email (SMTP), users, backups and languages are configured in the web UI (⚙️ menu).

| Variable | Default | Description |
|---|---|---|
| `TZ` | `America/Sao_Paulo` | Default time zone for reports and backups |
| `MONITOR_INTERVAL` | `15` | Seconds between monitoring cycles (`0` disables) |
| `MONITOR_FAILURE_THRESHOLD` | `2` | Consecutive failures before a device is marked offline |
| `HISTORY_RETENTION_DAYS` | `30` | Days of history kept (`0` = forever) |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | — | Telegram alerts (also configurable in ⚙️ → Alert channels) |
| `DISCORD_WEBHOOK_URL` | — | Discord channel webhook |
| `NTFY_URL` / `NTFY_TOKEN` | — | ntfy topic (e.g. `https://ntfy.sh/my-secret-topic`) and optional token |
| `ALERT_WEBHOOK_URL` | — | Receives a JSON POST on down/up |
| `ALERT_LANGUAGE` | `en` | Language of the channel messages (`en` or `pt`) |

Values set in the UI take precedence over the environment variables.
| `ADMIN_USER` / `ADMIN_PASSWORD` | — | Create or recover an admin from the environment (instead of the first-run screen) |
| `SECRET_KEY` | auto | Overrides the key stored in `data/secret.key` |
| `SNMP_METRICS_INTERVAL` | `60` | Seconds between SNMP metric collections (`0` disables) |
| `PORT` | `8080` | Port NetCable listens on inside the container; only useful with `network_mode: host` |
| `DISCOVERY_ALLOW_PUBLIC` | — | `1` allows network discovery on public IP ranges |
| `DISCOVERY_TIMEOUT` / `DISCOVERY_WORKERS` | `0.8` / `128` | Per-probe timeout (s) and parallel probes during discovery |
| `METRICS_TOKEN` | — | Enables `/metrics` for Prometheus, protected by this Bearer token |
| `METRICS_PUBLIC` | — | `true` enables `/metrics` without a token (only on a trusted network) |
| `AUDIT_RETENTION_DAYS` | `365` | Days the audit log is kept (`0` = forever) |
| `SESSION_HOURS` | `24` | How long a login lasts before asking for the password again |
| `LOGIN_MAX_FAILURES_IP` | `20` | Failed logins from one IP address in 5 minutes before that address must wait (5 per user name) |
| `FORWARDED_ALLOW_IPS` | `127.0.0.1` | Behind a reverse proxy: the proxy's address, so logins and the audit log see the real client IP |

## Running in production

- **Create the admin account right away** (or set `ADMIN_USER` / `ADMIN_PASSWORD`): until it exists, the first-run screen is open to anyone who reaches the page.
- **Use HTTPS.** The container serves plain HTTP; put a reverse proxy in front (Caddy, Nginx Proxy Manager, Traefik)
  and do not expose port 8080 to the internet. Set `FORWARDED_ALLOW_IPS` to the proxy's address (or `*` if only the proxy can reach the container),
  otherwise every login looks like it comes from the proxy and the per-IP login limit applies to everybody at once.
- **Keep a copy of `data/secret.key`** apart from the backups (see [Backups & restore](#backups--restore)).
- **Pin a version** (`ghcr.io/joao-monticelli/netcable:1.4.0`) and upgrade on purpose.
- **Turn on 2FA** for admin accounts (My profile).
- Sessions last `SESSION_HOURS` (24 h). Changing a password ends that user's other sessions; so does an admin resetting
  the password, disabling the account or removing its 2FA.
- `/api/health` only answers `status`, `api` and `version`; the full diagnostics (database path, monitor, alert channels)
  are at `/api/health/details` for logged-in users (⚙️ → Diagnostics).

## Rack view and 3D room

The editor header switches between three views of the same map: **Map**, **Racks** and **3D**.

<img width="49%" alt="NetCable 3D room with two racks and a cart" src="docs/screenshots/3d-room.png" /> <img width="49%" alt="NetCable 3D close-up of a rack with patch cords" src="docs/screenshots/3d-close-up.png" />

- **Racks**: tabs with the racks of the map; front and rear side by side (or only one of them); the cables drawn between the
  real ports, *Hanging* or *Tidy* (through the side cable managers), coloured by link state or by kind (fiber/copper). Devices
  plugged in from outside the rack (a PC, an access point, another rack) are listed beside it with their cables. Click a
  device, a port or a cable to see it in the **inspector** (state, IP, SNMP metrics, every port and what is plugged into it)
  and edit it. At the bottom, the **event log** shows the status changes of the history and the ones seen live.
- **3D**: the racks in a row in a room, the devices with their real fronts, patch cords, cables between racks over the top
  and the devices from outside the rack on a cart. Drag to orbit, wheel to zoom, right button to pan; click for the
  inspector, double-click to fly to a device. Offline devices blink red.

### Photos of the real devices

In ⚙️ → *Device models*, each model can have a **front photo** and a **rear photo** (PNG, JPEG or WebP): pick the file,
drop it on the slot, or click the slot and paste (Ctrl+V) an image copied from another program. Images are shrunk in the
browser before being sent (about 1600 px wide, under 450 KB); cut-outs with a transparent background keep it.

On the front photo, **drag a box over the block of ports**: the model's ports are laid out inside that box (the number of rows
follows its shape), so the cables plug in where the real ports are. Without a box, a default area on the right is used.

The photos replace the drawing everywhere the device is mounted in a rack: on the **map** (ports still take cables), in the
**rack view** (front and rear) and in the **3D room** (textures of the front and the back). The **Photos** button in the rack
view and the 3D room switches back to the drawing, for every view at once (remembered per browser); it only appears when a
model has a photo.

Each photo is stored once and served at `/api/fotos/<sha256 of the image>` with a permanent cache, so a map on a TV
(refreshed every 10 s) downloads it only once. That address works without login, like the public map link: it cannot be
guessed without the image itself. Map exports and backups carry the photos inside the file.

### Tower servers on a shelf

Not every server is screwed to the rails: a tower case such as a **Dell T610** stands on a **shelf** (a tray screwed in
like rack-mount gear). NetCable draws it the same way:

1. Add a device of type **Shelf** to the rack (1U by default). The open space above it is marked on the map
   (*20U above the shelf*) while you edit.
2. In ⚙️ → *Device models*, create the tower with **Shape: Tower case** and choose the **height in U** it takes standing up
   (about 10U for a T610) and the **width in the rack**: full, half (2 side by side), one third or one quarter.
3. Add the servers with that model: the position list shows the places **on the shelf** first (*U4–U13 · on the left · on
   Shelf 1*). On the map, drag a tower **sideways**; it snaps against the sides of the rack and its neighbour, and lands on
   the shelf when dropped close to it.

Dragging the shelf carries the towers standing on it (if they all fit at the new place). Two devices may share a U as long as
they do not overlap across the rack; the server checks it on every save. In the rack view the rear is mirrored (the tower on
the left at the front is on the right at the back), and the 3D room shows the shelf and the tower cases with their depth.
The *width* option also works for rack-mount gear that only takes half of the rack, e.g. a small router on a tray.

The 3D view runs in the **browser** (WebGL), not on the server: it adds nothing to the NetCable container. Three.js is only
downloaded when someone opens the 3D view, it is hidden when the browser has no WebGL, and it can be turned off per browser in
⚙️ → *Turn off the 3D view*. *Shadows* can be switched off for slower computers.

## Large networks: shortcuts between maps

Split a big network into several maps (one per site, floor or rack room) and create an **overview map** with shortcuts:
**Add → type "Shortcut to another map"**, pick the target map. The shortcut shows how many devices are online/offline over there,
turns red when anything is down, and **double-click** (or a single click in view mode) opens that map. Shortcuts can be cabled
like any device (e.g. the WAN link between two sites) and are kept in backups/exports (re-linked by map name on import).

## Network discovery

Click the 📡 radar button in the editor toolbar, enter a range (`192.168.1.0/24`, `10.0.0.10-10.0.0.60` or a single IP) and **Scan**.
The NetCable server pings every address and checks common ports (SSH, HTTP/S, SMB, RDP, DNS, printers, cameras, Proxmox, Synology),
then lists what answered with its reverse-DNS name and a suggested type (from the open ports and hints in the name, such as
`printer`, `cam`, `sw-`, `ap-`, `nas`; phones, VoIP and IoT devices, or anything without evidence, are suggested as **Other**). Devices already on a map are flagged and unchecked.
Pick what you want, adjust names/types and click **Add to the map**, then save.

- Only private ranges (10/8, 172.16/12, 192.168/16, 100.64/10) of up to 1024 addresses are allowed. Set `DISCOVERY_ALLOW_PUBLIC=1` to scan public ranges in a lab.
- In Docker the default bridge network can reach your LAN, so scanning works. **MAC addresses** are only shown with host networking,
  because in bridge mode the container cannot see your LAN's ARP table. To enable it, replace `ports:` with `network_mode: host`
  and, if port 8080 is already taken on the host, set `PORT` (e.g. `PORT=3080` on TrueNAS):

  ```yaml
  services:
    netcable:
      image: ghcr.io/joao-monticelli/netcable:latest
      network_mode: host        # instead of ports:
      environment:
        - PORT=3080             # NetCable listens here: http://SERVER-IP:3080
  ```
- Editors and admins can scan; viewers cannot.

### Cables from LLDP/CDP

Switches that speak **LLDP** (most brands) or **CDP** (Cisco and others) know who is plugged into each port. In the editor,
⚙️ → **Discover cables (LLDP/CDP)** asks every device of the map monitored by **SNMPv3** for its neighbors and lists:

- **Cables found** between devices of the map, with the port on each side (*Core switch (ge-0/0/1) ↔ Firewall (port1)*).
  A cable seen from both ends shows once; cables that already exist are marked *already connected*.
- **Neighbors not on the map** (name, IP, platform and the port where they were seen), which you can add as devices.

Neighbors are matched to devices by management IP, then by name (`sw-core.company.local` matches a device named *SW Core*).
Pick what you want and click **Add to the map**: when the device is in a rack and the port name matches one of its ports
(`ge-0/0/3`, `GigabitEthernet1/0/3`, `port3`), the cable goes into that port; otherwise it is drawn side to side with the port
names as its label. Save the map to keep the cables. It uses the SNMPv3 credentials already saved on each device.

## SNMP metrics

For devices monitored with **SNMPv3**, NetCable collects every minute (`SNMP_METRICS_INTERVAL`):

| Metric | Sources (first that answers) |
|---|---|
| CPU | HOST-RESOURCES `hrProcessorLoad`, Cisco `cpmCPUTotal5minRev`, UCD `ssCpuIdle` (Linux/NAS) |
| Memory | HOST-RESOURCES `hrStorageRam`, UCD `memTotalReal/memAvailReal`, Cisco memory pools |
| Temperature | ENTITY-SENSOR (°C sensors), LM-SENSORS, MikroTik, Cisco `ciscoEnvMonTemperature` (highest sensor) |
| Ports | IF-MIB: name, description (alias), link status, speed, traffic (64-bit counters) and errors |

- On the map: temperature and CPU next to the device; in racks, **port N lights up with the real link of the N-th physical interface** (RJ45 first, then SFP) and the tooltip shows name, description, speed and traffic.
- Click **View metrics** in the device (or click the device in view mode) for charts (1 h / 24 h / 7 days, also as a table) and the port table.
- **Alerts:** ⚙️ → Alert channels → *Temperature and CPU limits* (default 75 °C and 95%; `0` disables). An alert fires after 3 readings in a row above the limit and again when it returns to normal. Maintenance windows mute them too.
- SNMPv3 **context** is optional (some devices use one per VRF/instance).
- Tested against a simulated SNMPv3 agent ([snmpsim](https://github.com/etingof/snmpsim)) in CI; please open an issue with your device model if a metric shows "—".

## Smart alerts

- **Uplink (depends on):** open a device and pick the device it depends on (e.g. the switch it is plugged into).
  Faster: open your gateway/firewall and click **Use as root and compute uplinks from cables** — NetCable walks the cables and fills in every uplink. Save the map.
- When an uplink goes down, devices behind it are shown in **amber (unreachable)**, don't send their own alert and are listed in the uplink's alert
  (*"Core switch OFFLINE — 12 devices behind it unreachable: …"*). When it comes back, one recovery alert lists them too.
- **Maintenance:** 🔧 in the toolbar mutes the whole map for 1–24 h; inside a device you can mute just that device.
  Monitoring and history keep running; devices that went down during maintenance don't send a "back online" alert afterwards.
- **Maintenance calendar:** 🔧 → **Schedule / calendar…** plans a window for later (e.g. Saturday 22:00 → 02:00) or **every week**
  (e.g. every Sunday at 02:00 for 2 h, in the system time zone), for the whole map or one device. *End maintenance* during a weekly
  window skips only that occurrence.
- **Acknowledge (*I'm on it*):** open a device that is offline and click **I'm on it** (optionally with a note). The channels get
  *"👀 ana acknowledged the alert and is on it"*, the map shows 👁 on the device, and the acknowledgement goes away by itself when
  the device comes back (the recovery alert says who was on it).
- **Reminders:** ⚙️ → **Alert channels** → *Reminder for devices that stay offline* repeats the alert every 15 min … 4 h while a
  device is still down and nobody acknowledged it (off by default). Maintenance and the uplink rules apply to reminders too.
- **Escalation:** ⚙️ → **Alert channels** → *Escalation*: when a device stays offline for 15 min … 8 h and nobody clicked
  *I'm on it*, NetCable sends **one** *"🚨 Escalated alert"* per outage to other people: e-mail addresses, a Telegram chat
  (same bot as the main channel) and/or an ntfy topic. Off by default; maintenance and uplink rules apply.
- **Channels:** ⚙️ → **Alert channels** (admins) for Discord, ntfy (push notifications on your phone), Telegram and a generic JSON webhook, each with a *Test* button. Tokens and URLs are stored encrypted.

## HTTP(S) and certificate monitoring

Pick **HTTP(S): website, API or web panel** as the monitoring method of a device:

- **URL** — e.g. `https://intranet.local/health`. Empty means `http://<device IP>/`.
- **Expected status** — empty accepts any 2xx/3xx; set `200`, `401`… to require one code.
- **Text on page** — optional; the device is offline when the text is missing (catches "200 OK" error pages).
- **Verify the certificate** — turn off for devices with self-signed certificates (printers, NAS, firewalls).
- **Certificate warning** — alert when the certificate expires in N days or less (default 14, `0` turns it off).
  The certificate is read even when it is self-signed, so you also get warned about internal devices.
  One alert is sent when it gets close (or expires) and another when it is renewed; maintenance windows mute it.

The map shows the days left (🔒 `12d`, amber at 14 days or less, red when expired) and the HTTP error when the check fails.

## SLA report, audit log and Prometheus

- **SLA report:** ⚙️ → **History** → *Availability* → **Export SLA (CSV)** for 7, 30 or 90 days: availability %, downtime
  (`h:mm:ss` and seconds), outages and average latency of every device. Opens directly in Excel/LibreOffice.
  The period is limited by `HISTORY_RETENTION_DAYS` (default 30): raise it if you need 90-day reports.
- **Audit log:** ⚙️ → **Audit log** (admins): logins (including failed and blocked ones), users created/changed/deleted,
  maps created/renamed/saved/deleted/imported, public links, maintenance, settings and backups, with user, time and IP.
  Passwords and secrets are never logged.
- **Prometheus:** set `METRICS_TOKEN` and scrape `/metrics`:

  ```yaml
  scrape_configs:
    - job_name: netcable
      metrics_path: /metrics
      authorization: { credentials: "your-metrics-token" }
      static_configs: [{ targets: ["netcable:8080"] }]
  ```

  Series: `netcable_device_up`, `netcable_device_unreachable`, `netcable_device_maintenance`, `netcable_device_latency_ms`,
  `netcable_device_cpu_percent`, `netcable_device_memory_percent`, `netcable_device_temperature_celsius`,
  `netcable_http_status_code`, `netcable_tls_cert_expiry_days` (labels `map`, `device`, `ip`, `type`, `mode`) and
  `netcable_monitor_*`.

## Two-factor authentication

Each user can turn it on in **My profile** → *Two-factor authentication*: scan the QR code with any authenticator app
(Google Authenticator, Microsoft Authenticator, Authy, 1Password…), type the 6-digit code and keep the 10 recovery codes shown.
From then on, logging in asks for the code after the password. Wrong codes count towards the same lockout as wrong passwords.

- Lost the phone? Log in with a recovery code (each works once) and generate new ones in the profile.
- An admin can remove someone's 2FA in ⚙️ → **Users** (the shield button). If the only admin is locked out:
  `docker compose exec netcable python -m app.redefinir_2fa <username>`.
- The secret is stored encrypted with the secret key (and re-encrypted by the key rotation command).

## Login with LDAP / Active Directory

⚙️ → **Directory (LDAP/AD)** (admins) lets people log in with their company username and password:

1. **Server**: `ldaps://dc01.company.local` (port 636) or `ldap://…` with **STARTTLS**. Plain `ldap://` sends passwords
   unencrypted, so use it only in a lab. Turn off *Verify the certificate* only for a self-signed lab directory.
2. **Search base** (`dc=company,dc=local`) and a **service account** (bind DN + password, read-only is enough; empty for
   anonymous search). The password is stored encrypted.
3. **User filter**: the default finds `sAMAccountName` (AD), `uid` (OpenLDAP) or `userPrincipalName`; `{usuario}` is the name typed.
4. **Groups → roles**: the admins, editors and viewers groups (full DN or just the group name). People in none of them
   cannot log in, unless you choose *Log in as viewer/editor* for them. Direct membership counts (`memberOf`, `member`, `memberUid`).
5. **Test** with a username (and optionally the password) to see the account, its groups and the role it would get.

The NetCable account is created at the first login (marked **LDAP** in ⚙️ → Users) and its role and e-mail are refreshed at
every login. The password is never stored: it is checked by the directory each time. **Local accounts keep working** (a local
account always wins over a directory account with the same name), so if the directory is down the admin can still log in.
Two-factor authentication works for directory users too. An admin can still disable a directory user in NetCable.

## Public status page

⚙️ → **Public status page** → *Turn on* gives the map an address like `http://server:8080/status/<token>`, separate from the
public map link. It shows, for each device marked **Show on the status page** (on by default), its name, current status
(operational / down / under maintenance) and one bar per day with its availability over the last 90 days, plus maintenance in
progress or scheduled for the next 14 days (with its reason). It shows **no IPs, ids or network layout**, refreshes every minute
and can be given a new address or turned off at any time. Days older than `HISTORY_RETENTION_DAYS` show as *no data*.

**Incidents:** ⚙️ → **Incidents** (or the *Incidents* button in the status page window) posts what is going on —
a title, the impact (*minor*, *partial outage*, *down*), the affected services and a message — and then updates as the
work goes on (*Investigating → Identified → Monitoring → Resolved*). The page shows the timeline, newest first, and the
banner at the top follows open incidents. Resolved incidents stay on the page for 7 days. Editors and admins can post.

## Rotating the secret key

`data/secret.key` encrypts the stored secrets (SMTP/SNMP passwords, alert channels, HTTP monitor URLs) and signs logins.
If it may have leaked, rotate it:

```bash
docker compose stop netcable
docker compose run --rm netcable python -m app.rotacao_chave
docker compose start netcable
```

Every secret is re-encrypted with a new key in one transaction; a copy of the database and of the old key is kept in
`data/backups/` (the old key is only needed to restore older backups). Everybody has to log in again.
If you set `SECRET_KEY` yourself, run it with `--nova-chave "<new value>"` and then update the variable.
If the database leaked too, also change the passwords and tokens stored in NetCable: rotating the key does not make
already leaked secrets safe again.

## Backups & restore

- ⚙️ → **Backup** (admins): daily time, how many files to keep, destination folder and a *Back up now* button.
  In Docker the folder must be inside a mounted volume (default `/app/data/backups`; mount another volume to send them to your NAS).
- Each `.zip` contains `netcable.db` (everything: users, history, settings), one JSON per map and the model catalog.
- **Restore maps:** on the projects screen click **Import** and choose the `.zip` (or a single map `.json`). Imports always create new projects; nothing is overwritten.
- **Restore everything:** stop the container and replace `data/netcable.db` with the one inside the `.zip`.
  Also put back the `data/secret.key` of the same installation.
- **`secret.key` is not in the `.zip`** (whoever holds a backup could otherwise decrypt the stored passwords).
  Keep a copy of it somewhere safe: a database restored without its key loses the SNMP/e-mail/alert passwords, and
  users with 2FA cannot log in (an admin can remove their 2FA, see [Two-factor authentication](#two-factor-authentication)).

The database is also copied automatically to `data/backups/` before any schema upgrade.

## Upgrading

```bash
docker compose pull && docker compose up -d
```

You can jump several versions at once (e.g. 1.0 → 1.4): your maps, users, history and settings stay in the data folder,
which the new image keeps using. On start-up NetCable brings the database up to date by itself:

1. If there is anything to change, it first saves a copy of the database, untouched, in
   `data/backups/pre-migracao-v<N>-<date>.db`.
2. It applies, in order, every upgrade step the database has not had yet. Each one runs once and only **adds** tables
   and columns: nothing is deleted or renamed.
3. If a step fails, NetCable does not start and the log says where the copy is. A step that stopped half-way finishes
   on the next start.

Every release is tested against databases built by the previous releases themselves (racks, models, port-to-port
cables, SNMP credentials, history): after the upgrade every row must be there and the old passwords must still work.

**Image tags.** `:latest` is always the latest **release**; `:1.4.0` (or `:1.4`) stays on that version until you change
it; `:edge` follows the development branch and is not meant for production.

**Going back to the previous version:** stop the container, run the previous tag (e.g. `:1.2.0`). It usually starts on
the upgraded database (it ignores the new columns). If it does not, also put back the copy: replace `data/netcable.db`
with `data/backups/pre-migracao-v<N>-<date>.db`. Changes made after the upgrade are lost in that case.

Upgrading from the old two-container setup (`netcable-backend` + `netcable-frontend`)? Point the compose file to the
single image above and keep the same data folder mounted at `/app/data`.

## Development

```bash
# API (http://localhost:8000)
cd backend && python -m venv venv && venv/bin/pip install -r requirements.txt
venv/bin/uvicorn app.main:app --reload

# UI (http://localhost:5173, proxies /api to :8000)
cd frontend && npm install && npm run dev

# Tests
cd backend && venv/bin/pytest -q
cd qa && npm install && npm run qa      # end-to-end robot, report in qa/relatorios/
```

Stack: React 18, Vite, React Flow · FastAPI, SQLAlchemy, SQLite · Docker, GitHub Actions.

### Project layout

| Path | What lives there |
|---|---|
| `backend/app/main.py` | Creates the FastAPI app: middleware, routers, background tasks, serves the built UI |
| `backend/app/rotas/` | API routes by subject: `contas` (setup, login, 2FA, LDAP, users), `configuracoes`, `mapas` (maps, links, status page, maintenance, history, SLA), `incidentes`, `rede` (discovery, LLDP/CDP cables), `prometheus` |
| `backend/app/nucleo.py`, `monitoramento.py` | Shared core (settings, secret key, encryption, auth) and background work (monitor cycle, reminders, SNMP metrics, reports, scheduled backups) |
| `backend/app/models.py`, `crud.py`, `database.py`, `migracoes.py` | Database models, queries and automatic migrations (SQLite) |
| `backend/app/snmp_service.py`, `metricas_snmp.py`, `monitor_http.py` | SNMP queries, SNMP metrics and the HTTP(S)/certificate check |
| `backend/app/alerts.py`, `regras_alerta.py`, `email_service.py` | Alert channels (Telegram, Discord, ntfy, webhook, email), smart alert rules, maintenance and acknowledgements |
| `backend/app/totp.py`, `ldap_auth.py`, `segredos.py`, `auditoria.py` | Two-factor authentication, LDAP/Active Directory login, secret key handling and the audit log |
| `backend/app/descoberta.py`, `cabos_lldp.py`, `backup.py`, `i18n.py` | Network discovery, cables from LLDP/CDP, backups/restore, server-side translations |
| `backend/tests/` | pytest suite (plus an SNMPv3 simulator used in CI) |
| `frontend/src/pages/` | Screens: login, projects, map editor, public shared view and public status page (loaded on demand) |
| `frontend/src/components/` | Network map (React Flow), racks, charts, sidebar and all modals |
| `frontend/src/components/rack/vista/`, `vista3d/` | Rack view (front/rear, cables, inspector, event log) and the optional 3D room (three.js, loaded on demand) |
| `frontend/src/i18n/` | UI translations (English and Portuguese) |
| `qa/` | End-to-end QA robot ([qa/README.md](qa/README.md)) |
| `install/` | Ready-made compose file for TrueNAS SCALE |

## Contributing

Issues and pull requests are welcome — bug reports with screenshots help a lot.
See the [CHANGELOG](CHANGELOG.md) for what changed in each version.

## License

MIT
