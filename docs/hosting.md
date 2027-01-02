# Run a multiplayer relay

[Player setup](play-together.md) · [Compare hosts](#choose-a-host) · [Deploy](#deploy-one-relay) · [Verify](#verify-from-two-networks) · [Recover](#update-or-roll-back)

**Start with one always-on Linux VM near your players.** For a small group starting from scratch, the $12 DigitalOcean Basic Droplet is a practical first trial. Choose a Google Compute Engine VM if you already operate on Google Cloud or get better latency there. For a game night on a single trusted network, the [desktop host](play-together.md#same-home-network) costs no extra hosting fee.

This is a **single-server pilot**. A host player leaving a dedicated room can hand leadership to a teammate. Losing the server itself ends every room. Test the intended audience size and complete the [launch checks](#before-opening-to-the-public) before advertising a public service.

![Local players reach a desktop host directly. Remote players connect to Caddy on 443, which forwards to the private relay on 7777.](archify/hosting.svg)

## Choose a host

The [relay](../src/server/server.ts) keeps the room list, seats and recent inputs in one process. The [game clients](../src/net/session.ts) run the simulation and supply snapshots. A second replica behind ordinary load balancing would have a separate list. Two friends could reach the same domain and still fail to find each other.

| Option | Example monthly cost in USD | What changes for players and operators |
| --- | --- | --- |
| [DigitalOcean Basic, regular CPU](https://www.digitalocean.com/pricing/droplets) | **$12** for 1 shared vCPU, 2 GiB RAM, 50 GiB SSD and 2,000 GiB transfer. [Overage](https://docs.digitalocean.com/platform/billing/bandwidth/) is $0.01/GiB beyond the team's accrued allowance. | Predictable cost for long sessions and game downloads. You operate the OS, firewall and backups. Shared CPU needs a load test. |
| [Compute Engine E2](https://cloud.google.com/products/compute/pricing/general-purpose) | **$17.88** before transfer in the example below. About **$29.76** with 100 GiB out to North America. | Same deployment. Fits an existing GCP project with IAM, IAP and billing controls. An [e2-small](https://docs.cloud.google.com/compute/docs/general-purpose-machines) exposes two virtual CPUs with 0.5 fractional vCPU and 2 GiB RAM. Test CPU headroom. |
| [Cloud Run](https://docs.cloud.google.com/run/docs/triggering/websockets) | Charges accrue while a WebSocket is open. Idle periods can cost less. | Managed infrastructure, but sockets time out after 5 minutes by default and at most 60 minutes. Affinity is best effort for later connections. Even a one-instance limit leaves disconnects and instance replacement. The [entry point](../src/server/main.ts) also reads `RR_PORT`, so the configured container port must match. Defer until room routing and reconnects survive instance loss. |

**Pricing assumptions, January 2, 2027.** These are list-price illustrations, without tax, discounts, domain, backups or optional monitoring. Reprice in the target region. For Iowa (`us-central1`) the estimate uses 730 hours × ($0.016752855 for the VM + $0.005 for an in-use IPv4 + 20 GiB × $0.000136986 for [balanced disk](https://cloud.google.com/compute/disks-image-pricing)). Add 99 × $0.12 with the first 1 GiB free under the example [Premium Tier network rates](https://cloud.google.com/vpc/network-pricing). The estimate assumes 100 GiB of traffic. Actual usage requires field measurements.

**How traffic grows.** In a four-player room with two spectators, one [10-byte input frame](../src/net/protocol.ts) per active player per tick at 60 Hz forwarded to five others would generate 4 × 60 × 10 × 5 = 12,000 bytes/s, about 41 MiB/hour outbound for those inputs alone. Actual batching, WebSocket/TLS/TCP overhead, asset loads, chat and join snapshots change the bill. Budget against provider network counters over representative sessions.

## Deploy one relay

### 1. Prepare the machine

1. Pick a region near the crew. For a split audience, compare the worst player's in-game ping, stalls and disconnects in each candidate region. Start with a supported Ubuntu LTS image, a stable public IPv4 address, SSH keys, automatic security updates scheduled around play sessions and a budget alert.
2. On DigitalOcean, [create a Droplet](https://docs.digitalocean.com/products/droplets/how-to/create/) and [attach a cloud firewall](https://docs.digitalocean.com/products/networking/firewalls/how-to/configure-rules/). Restrict SSH to your admin network. On Google Cloud, [create a regular VM](https://docs.cloud.google.com/compute/docs/instances/create-start-instance), [assign a static external IP](https://docs.cloud.google.com/compute/docs/ip-addresses/configure-static-external-ip-address) and scope [firewall rules](https://docs.cloud.google.com/firewall/docs/using-firewalls) to that VM. Prefer [IAP](https://docs.cloud.google.com/iap/docs/using-tcp-forwarding) for SSH, allowing TCP 22 only from `35.235.240.0/20` with IAM authorization. Remove any broader SSH rules after confirming access. The game needs no [Google Cloud service account](https://docs.cloud.google.com/compute/docs/access/create-enable-service-accounts-for-instances). [Spot eviction](https://docs.cloud.google.com/compute/docs/instances/spot) would end all sessions.
3. Point a DNS **A** record such as `play.example.org` to the server. Substitute your own hostname throughout. Only publish **AAAA** when IPv6 works end to end. Use a direct DNS record during qualification. Configure these inbound rules in the provider firewall and check both address families.
4. Install [Docker Engine](https://docs.docker.com/engine/install/ubuntu/) with the [Compose plugin](https://docs.docker.com/compose/install/linux/). Use a trusted deployment account. Treat [Docker access](https://docs.docker.com/engine/security/) as administrative access. Keep the Docker socket and cloud credentials out of both containers.

| Inbound | Who needs it | Purpose |
| --- | --- | --- |
| TCP 443 | Players and certificate authority | HTTPS game page and secure WebSocket (WSS) on the same host |
| TCP 80 | Public | Certificate validation and HTTP redirect |
| TCP 22 | Authorized administrators only | SSH or IAP as configured above |
| TCP 7777, Docker API, other ports | No public access | The relay and health endpoint stay on the private Docker network |

Allow the VM to resolve DNS, keep time, install updates and fetch images. Caddy needs outbound access for [automatic HTTPS](https://caddyserver.com/docs/automatic-https). Players only need outbound TCP 443 to the game host. No router port forwarding or game-specific UDP rule is needed on their networks.

### 2. Build and qualify a release

Use a clean checkout of the reviewed release on a Linux build host matching the VM architecture. Run these Bash commands from the repository root. Install Node.js 22.18+ for the checks. Set `RR_IMAGE` to a fresh local tag for each build and preserve the old image for rollback.

```bash
git status --short
git rev-parse HEAD
export RR_IMAGE="rubble-republic:$(git rev-parse HEAD)"
docker build --pull -t "$RR_IMAGE" .
docker image inspect "$RR_IMAGE" --format '{{.Id}}'
RR_IMAGE="$RR_IMAGE" bash deploy/test-stack.sh
```

Stop on any unexpected checkout change or failed command. Record the commit, image ID, Caddy image digest and [protocol](../src/net/protocol.ts). The [test](../deploy/test-stack.sh) uses [Compose 2.24.4 or newer](https://docs.docker.com/reference/compose-file/merge/) to replace the published ports with loopback-only temporary ports. It checks a redirect, HTTPS, assets, public health-route denial and WSS, then removes only the test project and its temporary local certificate volume. It does not check public DNS or a public certificate.

For separate build and production machines, use `docker image save -o ../relay.tar "$RR_IMAGE"` and `sha256sum ../relay.tar`. Transfer the archive and the matching `deploy/` directory over your authenticated admin connection. Verify `sha256sum relay.tar` against the build host, then run `docker image load -i relay.tar` on the VM. Set `RR_IMAGE` to the exact tag recorded above and check that the image ID matches.

### 3. Start the public endpoint

Operate from the directory containing `deploy/` on the VM. Keep the hostname, image tag and room cap with the release record and restore them in each new shell. Use a plain DNS name with no scheme, port or path for `RR_DOMAIN`.

```bash
export RR_DOMAIN=play.example.org
export RR_ROOMS=8
docker image inspect "$RR_IMAGE" --format '{{.Id}}'
docker compose -f deploy/compose.yaml config --quiet
docker compose -f deploy/compose.yaml pull edge
docker compose -f deploy/compose.yaml run --rm --no-deps edge caddy validate --config /etc/caddy/Caddyfile
docker compose -f deploy/compose.yaml up -d --wait --wait-timeout 120
docker compose -f deploy/compose.yaml ps
docker compose -f deploy/compose.yaml exec -T relay wget -qO- http://127.0.0.1:7777/healthz
```

Expect `{"ok":true,"rooms":0,"players":0}` on an empty relay. The count includes spectators. [Compose](../deploy/compose.yaml) runs the [game image](../Dockerfile) as `node` and the [Caddy edge](../deploy/Caddyfile) as UID 1000 with capabilities dropped and read-only root filesystems. Only Caddy [publishes ports](https://docs.docker.com/engine/network/port-publishing/), forwarding requests and [WebSocket upgrades](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy) to `relay:7777`. Keep the [Caddy data volume](https://caddyserver.com/docs/running) private and persistent. It holds certificate keys. Public certificate issuance may continue after the containers start.

The pilot sets [container limits](https://docs.docker.com/reference/compose-file/services/) of 768 MiB for the relay and 384 MiB for Caddy, with up to 128 tasks each. Check their actual use with `docker stats --no-stream`. Leave headroom for the host. Hitting a memory limit can end sessions.

## Verify from two networks

From an external machine with Node.js 22.18+ and the matching `deploy/` folder, run the [read-only checks](../deploy/check.mjs).

```bash
export RR_DOMAIN=play.example.org
curl -sSI "http://$RR_DOMAIN/"
node deploy/check.mjs "https://$RR_DOMAIN"
```

Expect a redirect to `https://play.example.org/` with no internal port. The check requires trusted TLS, game HTML and assets, a **404** at `/healthz` and an application-level pong over WSS. It never opens a room. Check the provider firewall separately for a closed public 7777.

Then run a [real multiplayer test](play-together.md#different-networks-or-the-internet) with the intended build.

1. On home broadband, open `https://play.example.org/`. Create a private, password-protected room. On cellular data with Wi-Fi off, open the same page on a phone. For the desktop game's server field use `wss://play.example.org`. Send the room code and password separately.
2. Confirm a wrong password fails. Join with the correct one. Ready both players, launch a mission and verify independent movement. Join a spectator and verify they can watch without taking a player seat.
3. Leave as the original host with a second active player still connected. Confirm that player gains control and can return to Home Turf. Leave as the rest of the crew and check the room count returns to zero.
4. On **staging**, interrupt a guest connection, restore it promptly and check recovery. Then restart the relay with a room active. Confirm the room disappears and players can create a new one. Record both outcomes, device, client version, network and server region.

## Before opening to the public

**Qualify the actual release downloads separately from the server.** The [packager](../tools/package.ts) uses ad hoc macOS signing and lacks a Windows publisher-signing step. Passing the [desktop rehearsal](../.github/workflows/native.yml) alone leaves the following checks open. Hold affected downloads if operating-system trust checks fail. Give players the verified HTTPS game link and keep their device protections on.

| Release target | Acceptance check |
| --- | --- |
| Mac | Use Developer ID signing and [Apple notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution). Download through a browser onto clean Intel and Apple silicon systems. Verify [Gatekeeper](https://support.apple.com/en-us/102445) accepts the expected publisher on first launch without an override. |
| Windows | Sign the distributable, check the expected publisher with [SignTool](https://learn.microsoft.com/en-us/windows/win32/seccrypto/using-signtool-to-verify-a-file-signature) using `signtool verify /pa /v "Rubble Republic.exe"`, then test a clean download on x64 and Arm64. Investigate any warning before distribution. |
| All clients | Generate checksums after signing and packaging. Test the matching release on desktop and on physical iOS and Android devices. Verify touch, [controller input](play-together.md#pair-a-controller), guest reconnect and host departure over different networks. Record client version, OS, device and outcome. |

**Qualify the service under realistic load.**

- **Trust and abuse.** Anyone who can reach the relay can attempt to open rooms. Private rooms are unlisted. A password protects only that room. TLS ends at Caddy and the relay can read messages. The room leader's client provides world snapshots. Treat this as cooperative play among trusted participants. For invitation-only access to the entire service, use a private network or an access-controlled gateway compatible with all clients and certificate validation. Before unrestricted discovery, qualify connection limits, rate controls, abuse reporting, privacy and incident response.
- **Capacity.** Eight rooms is an initial admission cap. Validate the planned concurrent room count with four active clients per room, spectators, repeated joins and a sustained session beyond one hour on the target VM. Record p95 round-trip time, stalls, resyncs, disconnects, CPU, memory and outbound bytes. Compare to a single-room baseline. Hold launch for state divergence, lost rooms or sustained resource pressure. [The four-client soak](../tools/soak.ts) exercises one local room. It cannot establish WAN capacity.
- **Monitoring.** Run the external check periodically and collect the internal health response, container restarts, CPU, memory, disk and data transfer privately. Alert on repeated failed pings, unexpected restarts, certificate problems, approaching room capacity or rising desync counts. Limit access and retention for logs, which may contain IP addresses. A [restart policy](https://docs.docker.com/engine/containers/start-containers-automatically/) handles process exits. Investigate unhealthy containers even when the process stays alive.
- **Growth.** Resize the VM if resource pressure comes first. If distant crews see high latency, offer separate region hostnames with independent room lists. Share the exact hostname with the code. For a seamless multi-host lobby, route each room to its owner and design state recovery, reconnect and failover tests before adding generic load balancing.

## Update or roll back

1. Keep the previous image, reference configuration, matching clients and protected Caddy data. Announce a maintenance window. Ask players to finish and stop creating rooms. Check the internal room count again immediately before switching. There is no automatic drain. A relay or proxy restart can disconnect players.
2. Test the next image on staging. Restore the matching `deploy/` files on the VM, set `RR_IMAGE` to the new tag, and repeat validation and startup. If the Caddyfile changed, run `docker compose -f deploy/compose.yaml up -d --force-recreate --wait edge` during maintenance so the edge reads the new file. Verify TLS, a room join and leadership transfer before reopening.
3. If checks fail, restore the previous configuration and image tag, repeat the same startup and edge refresh, then retest. Have web players reload the page and desktop players use the matching build. Keep clients and relay on the same protocol. A rollback restores the service without recovering in-memory rooms. Never remove the production certificate volume as part of rollback.

| Symptom | Check first |
| --- | --- |
| Browser shows a certificate warning | Stop. Verify A and AAAA, TCP 80/443, system time and `docker compose -f deploy/compose.yaml logs --tail 80 edge`. |
| Page opens but online play fails | Run the WSS check. Confirm the explicit `wss://` domain, no URL prefix, and WebSocket support on any upstream proxy. Try the cellular path to isolate managed-network filtering. |
| 502 or repeated disconnects | Inspect `docker compose -f deploy/compose.yaml ps` and `docker compose -f deploy/compose.yaml logs --tail 80 relay`. Check relay health, memory and restarts before restarting anything. |
| Code works for one guest only | Compare the exact server hostname, protocol, seat count and current code. Check for multiple independent replicas or stale DNS. |
