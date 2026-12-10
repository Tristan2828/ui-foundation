# The template's Compose file publishes Postgres on all interfaces with a default password

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The template's Compose file publishes Postgres on all interfaces with a default password** (the December 2026 review, read at `57760ee`, low, V). `template/docker-compose.yml` maps Postgres's port as `5432:5432`, so on a machine with no firewall the dev database is reachable from the network with the password in the file.

**Revisit when:** Next change to the template's Compose file or its dev setup. Then bind it to `127.0.0.1` and say so in the template's setup doc; check `check-backend-postgres.sh` and the CI service still connect.
