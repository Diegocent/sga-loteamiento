from app import app


def _iter_get_routes_without_path_params():
    for rule in app.url_map.iter_rules():
        if not rule.rule.startswith("/api/"):
            continue
        if "GET" not in rule.methods:
            continue
        if "<" in rule.rule:
            continue
        yield rule.rule


def test_all_get_endpoints_do_not_return_500():
    app.config["TESTING"] = True
    client = app.test_client()

    allowed_status = {200, 401, 403, 404, 405, 422}
    unexpected = []

    for route in _iter_get_routes_without_path_params():
        resp = client.get(route)
        if resp.status_code not in allowed_status:
            unexpected.append((route, resp.status_code))

    assert unexpected == [], f"Endpoints con estado inesperado: {unexpected}"
