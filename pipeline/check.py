# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "pandas>=2.2",
# ]
# ///
"""Vérifie que web/data/seasons.json et web/data/players.json respectent docs/CONTRACT.md."""

from __future__ import annotations

import json
import math
from pathlib import Path
import sys
import tarfile

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "raw"
DATA_DIR = ROOT / "web" / "data"

EXPECTED_ZONES = {"rim", "paint", "mid", "corner3", "above3", "back"}
MAX_SEASONS_BYTES = 400 * 1024
MAX_PLAYERS_BYTES = 300 * 1024

# Valeurs de référence de la ligue NBA (part des 3 points, tolérance 0,5 point).
BENCHMARK_PCT3 = {
    "1996-97": 0.212,
    "1997-98": 0.159,
    "2024-25": 0.421,
}
PCT3_TOLERANCE = 0.005

EXPECTED_PLAYER_IDS = [
    893, 977, 406, 947, 1495, 1717, 951, 959, 2544,
    201142, 201939, 201935, 201942, 203081, 203507,
    203999, 1629029, 1641705,
]


def check_zones(zones: dict, expected_shots: int, label: str, errors: list[str]) -> int:
    """Vérifie la structure et les totaux des 6 zones, et renvoie le total de tirs réussis."""
    if set(zones.keys()) != EXPECTED_ZONES:
        errors.append(f"{label} : clés de zones invalides ({sorted(zones.keys())})")
        return 0
    total_a = 0
    total_m = 0
    for key, z in zones.items():
        a, m = z["a"], z["m"]
        if a < 0 or m < 0 or m > a:
            errors.append(f"{label} zone {key} : valeurs incohérentes (a={a}, m={m})")
        total_a += a
        total_m += m
    if total_a != expected_shots:
        errors.append(f"{label} : somme des zones ({total_a}) != shots ({expected_shots})")
    return total_m


def check_raw_threes(season_id: str, start_year: int, expected_threes: int, expected_shots: int, errors: list[str]) -> None:
    """Compare shots et threes d'une saison aux lignes brutes de l'archive tar.xz."""
    archive_path = RAW_DIR / f"shotdetail_{start_year}.tar.xz"
    if not archive_path.exists():
        errors.append(f"{season_id} : archive brute absente ({archive_path})")
        return
    with tarfile.open(archive_path, "r:xz") as tar:
        stream = tar.extractfile(f"shotdetail_{start_year}.csv")
        if stream is None:
            errors.append(f"{season_id} : CSV illisible dans {archive_path}")
            return
        df = pd.read_csv(stream, usecols=["GAME_ID", "GAME_EVENT_ID", "PLAYER_ID", "SHOT_TYPE"])
    df = df.drop_duplicates(subset=["GAME_ID", "GAME_EVENT_ID", "PLAYER_ID"])
    raw_shots = len(df)
    raw_threes = int((df["SHOT_TYPE"] == "3PT Field Goal").sum())
    if raw_shots != expected_shots:
        errors.append(f"{season_id} : shots ({expected_shots}) != lignes brutes ({raw_shots})")
    if raw_threes != expected_threes:
        errors.append(f"{season_id} : threes ({expected_threes}) != lignes 3PT brutes ({raw_threes})")


def main() -> None:
    errors: list[str] = []

    seasons_path = DATA_DIR / "seasons.json"
    players_path = DATA_DIR / "players.json"
    for path in (seasons_path, players_path):
        if not path.exists():
            print(f"ERREUR : fichier manquant {path}", file=sys.stderr)
            sys.exit(1)

    seasons_bytes = seasons_path.stat().st_size
    players_bytes = players_path.stat().st_size
    if seasons_bytes > MAX_SEASONS_BYTES:
        errors.append(f"seasons.json trop lourd : {seasons_bytes / 1024:.1f} KB > 400 KB")
    if players_bytes > MAX_PLAYERS_BYTES:
        errors.append(f"players.json trop lourd : {players_bytes / 1024:.1f} KB > 300 KB")

    seasons_data = json.loads(seasons_path.read_text(encoding="utf-8"))
    players_data = json.loads(players_path.read_text(encoding="utf-8"))

    # 1. Vérification des métadonnées et de la grille hexagonale.
    grid = seasons_data.get("meta", {}).get("grid", {})
    if grid.get("spacing") != 2.4 or grid.get("radius") != 1.3856:
        errors.append(f"meta.grid inattendu : {grid}")

    cells = seasons_data["cells"]
    n_cells = len(cells)
    if n_cells == 0:
        errors.append("La grille cells est vide.")
    if [0, 0] not in cells and [0.0, 0.0] not in cells:
        errors.append("Aucune cellule (0, 0) trouvée dans cells.")
    else:
        dists = sorted(math.hypot(cx, cy) for cx, cy in cells if not (cx == 0 and cy == 0))
        if len(dists) < 6 or any(abs(d - 2.4) > 0.01 for d in dists[:6]):
            errors.append(f"Espacement autour de (0, 0) incorrect : {[round(d, 4) for d in dists[:6]]}")
    for idx, (cx, cy) in enumerate(cells):
        if not (-25.0 <= cx <= 25.0 and -5.25 <= cy <= 32.0):
            errors.append(f"Cellule {idx} hors bornes : ({cx}, {cy})")

    # 2. Vérification des 30 saisons.
    seasons = seasons_data["seasons"]
    if len(seasons) != 30:
        errors.append(f"Attendu 30 saisons, trouvé {len(seasons)}")

    cell_totals_all_seasons = [0] * n_cells
    by_id: dict[str, dict] = {}

    for i, s in enumerate(seasons):
        sid = s["id"]
        start_year = 1996 + i
        expected_sid = f"{start_year}-{str(start_year + 1)[-2:]}"
        by_id[sid] = s

        if sid != expected_sid or s["year"] != start_year + 1:
            errors.append(f"Saison {i} mal ordonnée : id={sid}, year={s['year']}")
        if s["shortLine"] != (start_year == 1996):
            errors.append(f"{sid} : shortLine invalide ({s['shortLine']})")

        a, m, t = s["a"], s["m"], s["t"]
        if not (len(a) == len(m) == len(t) == n_cells):
            errors.append(f"{sid} : longueurs a/m/t ({len(a)}, {len(m)}, {len(t)}) != cells ({n_cells})")
            continue

        for j in range(n_cells):
            if a[j] < 0 or m[j] < 0 or t[j] < 0:
                errors.append(f"{sid} cellule {j} : valeur négative")
                break
            if m[j] > a[j]:
                errors.append(f"{sid} cellule {j} : m ({m[j]}) > a ({a[j]})")
                break
            if t[j] > a[j]:
                errors.append(f"{sid} cellule {j} : t ({t[j]}) > a ({a[j]})")
                break
            cell_totals_all_seasons[j] += a[j]

        sum_a = sum(a)
        sum_t = sum(t)
        if sum_a > s["shots"]:
            errors.append(f"{sid} : somme des cellules ({sum_a}) > shots ({s['shots']})")
        if sum_t > s["threes"]:
            errors.append(f"{sid} : somme des 3PT en cellules ({sum_t}) > threes ({s['threes']})")
        if s["threesMade"] > s["threes"]:
            errors.append(f"{sid} : threesMade ({s['threesMade']}) > threes ({s['threes']})")

        check_zones(s["zones"], s["shots"], sid, errors)
        # Les 3 groupes ne se recouvrent pas : ensemble, ils font tous les tirs.
        if sum(g["a"] for g in s["groups"].values()) != s["shots"] or s["groups"]["three"]["a"] != s["threes"]:
            errors.append(f"{sid} : groupes incohérents ({s['groups']})")
        if s["groups"]["three"]["m"] != s["threesMade"]:
            errors.append(f"{sid} : 3 points réussis incohérents")
        check_raw_threes(sid, start_year, s["threes"], s["shots"], errors)

        expected_pct3 = s["threes"] / s["shots"]
        if abs(s["pct3"] - expected_pct3) > 0.0005:
            errors.append(f"{sid} : pct3 ({s['pct3']}) != threes/shots ({expected_pct3:.4f})")

    empty_cells = [j for j, total in enumerate(cell_totals_all_seasons) if total == 0]
    if empty_cells:
        errors.append(f"{len(empty_cells)} cellule(s) vide(s) sur les 30 saisons.")

    # 3. Comparaison de pct3 avec les références de la ligue.
    for sid, ref_pct in BENCHMARK_PCT3.items():
        if sid not in by_id:
            errors.append(f"Saison de référence absente : {sid}")
            continue
        actual = by_id[sid]["pct3"]
        diff = abs(actual - ref_pct)
        if diff > PCT3_TOLERANCE:
            errors.append(
                f"{sid} : pct3={actual * 100:.2f}% trop éloigné de {ref_pct * 100:.1f}% "
                f"(écart {diff * 100:.2f} pt > 0,5 pt)"
            )

    # 4. Vérification de players.json.
    players = players_data["players"]
    found_ids = [p["id"] for p in players]
    if found_ids != EXPECTED_PLAYER_IDS:
        errors.append(f"Liste des PLAYER_ID inattendue : {found_ids}")

    season_order = {s["id"]: i for i, s in enumerate(seasons)}
    for p in players:
        label = f"Joueur {p['name']} ({p['id']})"
        if p["from"] not in season_order or p["to"] not in season_order:
            errors.append(f"{label} : bornes de saisons invalides ({p['from']}..{p['to']})")
        elif season_order[p["from"]] > season_order[p["to"]]:
            errors.append(f"{label} : from ({p['from']}) > to ({p['to']})")
        total_m_zones = check_zones(p["zones"], p["shots"], label, errors)

        seen_idx: set[int] = set()
        sum_a = 0
        sum_m = 0
        sum_t = 0
        for item in p["c"]:
            idx, a_cnt, m_cnt, t_cnt = item
            if not (0 <= idx < n_cells) or idx in seen_idx:
                errors.append(f"{label} : index cellule invalide ou dupliqué ({idx})")
                break
            seen_idx.add(idx)
            if a_cnt <= 0 or m_cnt < 0 or t_cnt < 0 or m_cnt > a_cnt or t_cnt > a_cnt:
                errors.append(f"{label} cellule {idx} : valeurs incohérentes ({a_cnt}, {m_cnt}, {t_cnt})")
                break
            sum_a += a_cnt
            sum_m += m_cnt
            sum_t += t_cnt

        if sum_a > p["shots"]:
            errors.append(f"{label} : somme des cellules ({sum_a}) > shots ({p['shots']})")
        if sum_m > total_m_zones:
            errors.append(f"{label} : somme des tirs réussis en cellules ({sum_m}) > zones ({total_m_zones})")
        if sum_t > p["threes"]:
            errors.append(f"{label} : somme des 3PT en cellules ({sum_t}) > threes ({p['threes']})")
        if abs(p["fg"] - (total_m_zones / p["shots"])) > 0.0005:
            errors.append(f"{label} : fg ({p['fg']}) incohérent avec les zones")
        if abs(p["pct3"] - (p["threes"] / p["shots"])) > 0.0005:
            errors.append(f"{label} : pct3 ({p['pct3']}) incohérent avec threes/shots")

    if errors:
        print(f"ÉCHEC ({len(errors)} erreur(s)) :", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        sys.exit(1)

    print("OK — tous les contrôles du contrat sont passés.")
    print(f"  Saisons   : {len(seasons)} ({seasons[0]['id']} -> {seasons[-1]['id']})")
    print(f"  Joueurs   : {len(players)}")
    print(f"  Cellules  : {n_cells} (dont (0, 0) à l'index {cells.index([0, 0])})")
    print(f"  Tailles   : seasons.json = {seasons_bytes / 1024:.1f} KB, players.json = {players_bytes / 1024:.1f} KB")
    for sid, ref_pct in BENCHMARK_PCT3.items():
        actual = by_id[sid]["pct3"]
        print(f"  Réf {sid} : {actual * 100:.2f}% (attendu ~{ref_pct * 100:.1f}%, écart {abs(actual - ref_pct) * 100:.2f} pt)")


if __name__ == "__main__":
    main()
