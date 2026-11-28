"""Roda dentro do Pyodide, no navegador: atende as requisições do flask-shim.js
com o app Flask original do projeto (pelo test client do próprio Flask)."""
import importlib
import os
import sys

_cliente = None


def iniciar(ref: str, raiz: str) -> None:
    global _cliente
    sys.path.insert(0, raiz)
    os.chdir(raiz)
    modulo, _, nome = ref.partition(":")
    app = getattr(importlib.import_module(modulo), nome or "app")
    _cliente = app.test_client()


def requisicao(metodo, rota, cabecalhos, corpo):
    """Devolve (status, [[nome, valor], ...], corpo em bytes)."""
    if hasattr(cabecalhos, "to_py"):
        cabecalhos = cabecalhos.to_py()
    if corpo is not None and hasattr(corpo, "to_bytes"):
        corpo = corpo.to_bytes()
    resp = _cliente.open(
        rota, method=metodo, headers=[tuple(c) for c in cabecalhos], data=corpo
    )
    return resp.status_code, [[k, v] for k, v in resp.headers.items()], resp.get_data()
