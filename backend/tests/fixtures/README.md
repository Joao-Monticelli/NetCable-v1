# Databases of released versions (upgrade tests)

Each `vX.Y.Z/` folder holds the `netcable.db` and `secret.key` built by that released version with
`gerar_banco_versao.py`: a small but complete network (users, models, racks, port-to-port cables,
SNMPv3 credentials, history). `tests/test_atualizacao.py` upgrades every one of them to the current
code and checks that nothing is lost.

**On every release**, add the new version's folder (see the instructions at the top of
`gerar_banco_versao.py`), so the next releases are tested against it too.

The keys here are **test data only**: they encrypt fake passwords and are not used anywhere else.
