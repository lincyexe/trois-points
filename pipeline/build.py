# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "numpy>=1.26",
#   "pandas>=2.2",
# ]
# ///
"""Construit web/data/seasons.json et web/data/players.json depuis les tirs NBA (1996-2025)."""

from __future__ import annotations

from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import json
import math
from pathlib import Path
import tarfile
import time
import unicodedata
import urllib.request

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "raw"
OUT_DIR = ROOT / "web" / "data"

SOURCE_REPO = "https://github.com/shufinskiy/nba_data"
BASE_URL = f"{SOURCE_REPO}/raw/main/datasets/shotdetail_{{year}}.tar.xz"
START_YEAR = 1996
END_YEAR = 2025

# Grille hexagonale « pointy-top » en pieds (origine = centre du panier).
HEX_SPACING = 2.4
HEX_RADIUS = round(HEX_SPACING / math.sqrt(3.0), 4)
SQRT3 = math.sqrt(3.0)
X_LIMIT = 25.0
Y_MIN = -5.25
Y_MAX = 32.0

# Avant 2010, la NBA notait presque tous les tirs au panier au même point (0, 0).
# On répartit donc également les tirs des cellules situées à moins de 4 pieds du panier.
RIM_POOL_RADIUS = 4.0

# Correspondance entre SHOT_ZONE_BASIC (NBA) et les 6 zones du contrat.
ZONE_KEYS = ("rim", "paint", "mid", "corner3", "above3", "back")
ZONE_MAP = {
    "Restricted Area": "rim",
    "In The Paint (Non-RA)": "paint",
    "Mid-Range": "mid",
    "Left Corner 3": "corner3",
    "Right Corner 3": "corner3",
    "Above the Break 3": "above3",
    "Backcourt": "back",
}

USECOLS = [
    "GAME_ID",
    "GAME_EVENT_ID",
    "PLAYER_ID",
    "PLAYER_NAME",
    "SHOT_TYPE",
    "SHOT_ZONE_BASIC",
    "LOC_X",
    "LOC_Y",
    "SHOT_MADE_FLAG",
]

# Les 3 groupes racontés par la page.
GROUP_KEYS = ("close", "mid", "three")

# Les 18 joueurs suivis, identifiés par PLAYER_ID (les accents varient selon les saisons).
PLAYERS: list[tuple[int, str]] = [
    (893, "Michael Jordan"),
    (977, "Kobe Bryant"),
    (406, "Shaquille O'Neal"),
    (947, "Allen Iverson"),
    (1495, "Tim Duncan"),
    (1717, "Dirk Nowitzki"),
    (951, "Ray Allen"),
    (959, "Steve Nash"),
    (2544, "LeBron James"),
    (201142, "Kevin Durant"),
    (201939, "Stephen Curry"),
    (201935, "James Harden"),
    (201942, "DeMar DeRozan"),
    (203081, "Damian Lillard"),
    (203507, "Giannis Antetokounmpo"),
    (203999, "Nikola Jokić"),
    (1629029, "Luka Dončić"),
    (1641705, "Victor Wembanyama"),
]
PLAYER_IDS = {pid for pid, _ in PLAYERS}
PLAYER_NAMES = dict(PLAYERS)


def season_id_for(start_year: int) -> str:
    """Formate une saison NBA, ex. 1996 -> '1996-97'."""
    return f"{start_year}-{str(start_year + 1)[-2:]}"


def strip_accents(text: str) -> str:
    """Normalise les diacritiques pour vérifier les noms de joueurs entre saisons."""
    normalized = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in normalized if not unicodedata.combining(ch)).lower()


def download_archive(year: int) -> Path:
    """Télécharge l'archive tar.xz d'une saison dans raw/ si elle n'est pas en cache."""
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    target = RAW_DIR / f"shotdetail_{year}.tar.xz"
    if target.exists() and target.stat().st_size > 1000:
        return target

    url = BASE_URL.format(year=year)
    temp = target.with_suffix(".xz.tmp")
    request = urllib.request.Request(url, headers={"User-Agent": "trois-points-pipeline/1.0"})

    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=60) as response, temp.open("wb") as out:
                while chunk := response.read(65536):
                    out.write(chunk)
            temp.replace(target)
            return target
        except Exception:
            if temp.exists():
                temp.unlink()
            if attempt == 2:
                raise
            time.sleep(1 + attempt)
    return target


def download_all() -> None:
    """Télécharge en parallèle toutes les archives manquantes (1996 à 2025)."""
    years = range(START_YEAR, END_YEAR + 1)
    with ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(download_archive, years))


def load_season_frame(year: int) -> tuple[pd.DataFrame, int]:
    """Lit le CSV directement depuis l'archive tar.xz et supprime les doublons éventuels."""
    archive_path = RAW_DIR / f"shotdetail_{year}.tar.xz"
    expected_csv = f"shotdetail_{year}.csv"

    with tarfile.open(archive_path, "r:xz") as tar:
        member = tar.getmember(expected_csv)
        stream = tar.extractfile(member)
        if stream is None:
            raise RuntimeError(f"Impossible de lire {expected_csv} dans {archive_path}")
        df = pd.read_csv(stream, usecols=USECOLS)

    before = len(df)
    df = df.drop_duplicates(subset=["GAME_ID", "GAME_EVENT_ID", "PLAYER_ID"])
    dropped = before - len(df)
    return df, dropped


def hex_center(q: int, r: int) -> tuple[float, float]:
    """Centre (x, y) en pieds d'une cellule hexagonale pointy-top (q, r)."""
    cx = HEX_SPACING * (q + r / 2.0)
    cy = (HEX_SPACING * SQRT3 / 2.0) * r
    return cx, cy


def points_to_hex(x: np.ndarray, y: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Associe chaque point (x, y) en pieds à son hexagone pointy-top le plus proche (q, r)."""
    qf = x / HEX_SPACING - y / (HEX_SPACING * SQRT3)
    rf = (2.0 * y) / (HEX_SPACING * SQRT3)
    sf = -qf - rf

    q = np.round(qf)
    r = np.round(rf)
    s = np.round(sf)

    dq = np.abs(q - qf)
    dr = np.abs(r - rf)
    ds = np.abs(s - sf)

    # Arrondi cubique standard : on réajuste la composante ayant la plus grande erreur.
    fix_q = (dq > dr) & (dq > ds)
    fix_r = (~fix_q) & (dr > ds)

    q = np.where(fix_q, -r - s, q)
    r = np.where(fix_r, -q - s, r)
    return q.astype(np.int64), r.astype(np.int64)


def compute_zones(zone_series: pd.Series, made: np.ndarray) -> dict[str, dict[str, int]]:
    """Compte les tirs tentés (a) et réussis (m) par zone NBA du contrat."""
    mapped = zone_series.map(ZONE_MAP)
    if mapped.isna().any():
        unknown = sorted(zone_series[mapped.isna()].unique().tolist())
        raise ValueError(f"Zone(s) NBA inconnue(s) : {unknown}")

    zones = {key: {"a": 0, "m": 0} for key in ZONE_KEYS}
    for key in ZONE_KEYS:
        mask = (mapped == key).to_numpy()
        zones[key]["a"] = int(mask.sum())
        zones[key]["m"] = int(made[mask].sum())
    return zones


def group_of(zone_series: pd.Series, is_three: np.ndarray) -> np.ndarray:
    """Classe chaque tir : three (3 points), close (raquette, panier compris) ou mid (le reste).

    En 1996-97 la ligne était plus proche : des tirs à 3 points y sont classés « Mid-Range ».
    On regarde donc d'abord la valeur du tir, puis sa zone.
    """
    close = zone_series.map(ZONE_MAP).isin(["rim", "paint"]).to_numpy()
    return np.where(is_three == 1, "three", np.where(close, "close", "mid"))


def compute_groups(groups: np.ndarray, made: np.ndarray) -> dict[str, dict[str, int]]:
    """Compte les tirs tentés (a) et réussis (m) des 3 groupes, sans recouvrement."""
    return {
        key: {"a": int((groups == key).sum()), "m": int(made[groups == key].sum())}
        for key in GROUP_KEYS
    }


def pool_rim(counts: dict[tuple[int, int], list[int]]) -> dict[tuple[int, int], list[int]]:
    """Répartit également les tirs pris à moins de 4 pieds du panier (totaux conservés)."""
    span = range(-4, 5)
    rim = [(q, r) for r in span for q in span if math.hypot(*hex_center(q, r)) < RIM_POOL_RADIUS]
    totals = [sum(counts.get(qr, [0, 0, 0])[k] for qr in rim) for k in range(3)]
    pooled = {qr: values for qr, values in counts.items() if qr not in rim}
    for i, qr in enumerate(rim):
        # Le reste de la division est donné aux premières cellules.
        share = [total // len(rim) + (i < total % len(rim)) for total in totals]
        if share[0] > 0:
            pooled[qr] = share
    return pooled


def aggregate_cells(
    x: np.ndarray,
    y: np.ndarray,
    made: np.ndarray,
    is_three: np.ndarray,
) -> dict[tuple[int, int], list[int]]:
    """Regroupe les tirs dans les hexagones situés sur le demi-terrain (y <= 32)."""
    in_halfcourt = y <= Y_MAX
    x_sub = x[in_halfcourt]
    y_sub = y[in_halfcourt]
    m_sub = made[in_halfcourt]
    t_sub = is_three[in_halfcourt]

    q, r = points_to_hex(x_sub, y_sub)
    cx = HEX_SPACING * (q + r / 2.0)
    cy = (HEX_SPACING * SQRT3 / 2.0) * r

    # On garde uniquement les cellules dont le centre reste dans le cadre du parquet.
    valid = (np.abs(cx) <= X_LIMIT) & (cy >= Y_MIN) & (cy <= Y_MAX)
    q = q[valid]
    r = r[valid]
    m_sub = m_sub[valid]
    t_sub = t_sub[valid]

    grouped = pd.DataFrame({"q": q, "r": r, "m": m_sub, "t": t_sub}).groupby(["q", "r"], sort=False)
    counts: dict[tuple[int, int], list[int]] = {}
    summary = grouped.agg(a=("m", "size"), m=("m", "sum"), t=("t", "sum"))
    for (cell_q, cell_r), row in summary.iterrows():
        counts[(int(cell_q), int(cell_r))] = [int(row["a"]), int(row["m"]), int(row["t"])]
    return counts


def init_player_accumulators() -> dict[int, dict]:
    """Initialise les compteurs cumulés pour chacun des 18 joueurs suivis."""
    acc: dict[int, dict] = {}
    for pid, name in PLAYERS:
        acc[pid] = {
            "id": pid,
            "name": name,
            "from": None,
            "to": None,
            "shots": 0,
            "made": 0,
            "threes": 0,
            "dist_sum": 0.0,
            "zones": {key: {"a": 0, "m": 0} for key in ZONE_KEYS},
            "groups": {key: {"a": 0, "m": 0} for key in GROUP_KEYS},
            "cells": defaultdict(lambda: [0, 0, 0]),
        }
    return acc


def update_player_accumulators(acc: dict[int, dict], season_id: str, df: pd.DataFrame) -> None:
    """Ajoute les tirs d'une saison aux compteurs des 18 joueurs suivis (filtrage par PLAYER_ID)."""
    subset = df[df["PLAYER_ID"].isin(PLAYER_IDS)]
    if subset.empty:
        return

    for pid, group in subset.groupby("PLAYER_ID", sort=False):
        pid_int = int(pid)
        expected_norm = strip_accents(PLAYER_NAMES[pid_int])
        seen_names = group["PLAYER_NAME"].dropna().unique()
        for seen in seen_names:
            if strip_accents(str(seen)) != expected_norm:
                raise ValueError(
                    f"Incohérence PLAYER_ID={pid_int} ({season_id}) : "
                    f"attendu {PLAYER_NAMES[pid_int]!r}, trouvé {seen!r}"
                )

        entry = acc[pid_int]
        if entry["from"] is None:
            entry["from"] = season_id
        entry["to"] = season_id

        x = group["LOC_X"].to_numpy(dtype=np.float64) / 10.0
        y = group["LOC_Y"].to_numpy(dtype=np.float64) / 10.0
        made = group["SHOT_MADE_FLAG"].to_numpy(dtype=np.int64)
        is_three = (group["SHOT_TYPE"] == "3PT Field Goal").to_numpy(dtype=np.int64)

        entry["shots"] += len(group)
        entry["made"] += int(made.sum())
        entry["threes"] += int(is_three.sum())
        entry["dist_sum"] += float(np.hypot(x, y).sum())

        season_zones = compute_zones(group["SHOT_ZONE_BASIC"], made)
        for key in ZONE_KEYS:
            entry["zones"][key]["a"] += season_zones[key]["a"]
            entry["zones"][key]["m"] += season_zones[key]["m"]

        season_groups = compute_groups(group_of(group["SHOT_ZONE_BASIC"], is_three), made)
        for key in GROUP_KEYS:
            entry["groups"][key]["a"] += season_groups[key]["a"]
            entry["groups"][key]["m"] += season_groups[key]["m"]

        season_cells = aggregate_cells(x, y, made, is_three)
        for qr, (a_cnt, m_cnt, t_cnt) in season_cells.items():
            cell = entry["cells"][qr]
            cell[0] += a_cnt
            cell[1] += m_cnt
            cell[2] += t_cnt


def is_close(x: float, y: float) -> int:
    """1 si la case est dans la raquette (16 pieds de large, jusqu'à la ligne des lancers francs)."""
    return int(abs(x) <= 8.0 and y <= 13.75)


def clean_coord(value: float) -> float | int:
    """Arrondit une coordonnée à 3 décimales en évitant -0.0."""
    rounded = round(value, 3)
    return 0 if rounded == 0 else rounded


def build_grid(season_cells_list: list[dict[tuple[int, int], list[int]]]) -> tuple[list[list[float | int]], dict[tuple[int, int], int]]:
    """Construit la liste ordonnée des cellules non vides sur au moins une des 30 saisons."""
    active_qr: set[tuple[int, int]] = set()
    for cell_map in season_cells_list:
        active_qr.update(cell_map.keys())

    if (0, 0) not in active_qr:
        raise RuntimeError("La cellule (0, 0) est absente des données.")

    # Tri par rangée (r) puis colonne (q) pour un ordre déterministe.
    ordered_qr = sorted(active_qr, key=lambda qr: (qr[1], qr[0]))
    cells = [[clean_coord(cx), clean_coord(cy)] for cx, cy in (hex_center(q, r) for q, r in ordered_qr)]
    index_map = {qr: idx for idx, qr in enumerate(ordered_qr)}
    return cells, index_map


def write_compact_json(path: Path, payload: dict) -> int:
    """Écrit un JSON compact UTF-8 et renvoie sa taille en octets."""
    path.parent.mkdir(parents=True, exist_ok=True)
    raw = json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
    path.write_text(raw, encoding="utf-8")
    return path.stat().st_size


def main() -> None:
    download_all()

    raw_seasons: list[dict] = []
    season_cells_list: list[dict[tuple[int, int], list[int]]] = []
    players_acc = init_player_accumulators()
    total_duplicates = 0

    for year in range(START_YEAR, END_YEAR + 1):
        sid = season_id_for(year)
        df, dropped = load_season_frame(year)
        total_duplicates += dropped

        x = df["LOC_X"].to_numpy(dtype=np.float64) / 10.0
        y = df["LOC_Y"].to_numpy(dtype=np.float64) / 10.0
        made = df["SHOT_MADE_FLAG"].to_numpy(dtype=np.int64)
        is_three = (df["SHOT_TYPE"] == "3PT Field Goal").to_numpy(dtype=np.int64)

        games = int(df["GAME_ID"].nunique())
        shots = len(df)
        threes = int(is_three.sum())
        threes_made = int((is_three & made).sum())

        cell_counts = pool_rim(aggregate_cells(x, y, made, is_three))
        season_cells_list.append(cell_counts)

        raw_seasons.append(
            {
                "id": sid,
                "year": year + 1,
                "games": games,
                "shots": shots,
                "threes": threes,
                "threesMade": threes_made,
                "pct3": round(threes / shots, 4),
                "threesPerTeamGame": round(threes / (2 * games), 2),
                "avgDist": round(float(np.hypot(x, y).mean()), 2),
                "shortLine": year == 1996,
                "zones": compute_zones(df["SHOT_ZONE_BASIC"], made),
                "groups": compute_groups(group_of(df["SHOT_ZONE_BASIC"], is_three), made),
            }
        )

        update_player_accumulators(players_acc, sid, df)

    cells, cell_index = build_grid(season_cells_list)
    n_cells = len(cells)

    # Remplit les tableaux denses a, m, t pour chaque saison.
    for season, cell_counts in zip(raw_seasons, season_cells_list):
        a = [0] * n_cells
        m = [0] * n_cells
        t = [0] * n_cells
        for qr, (a_cnt, m_cnt, t_cnt) in cell_counts.items():
            idx = cell_index[qr]
            a[idx] = a_cnt
            m[idx] = m_cnt
            t[idx] = t_cnt
        season["a"] = a
        season["m"] = m
        season["t"] = t

    seasons_payload = {
        "meta": {
            "source": f"{SOURCE_REPO} (Apache-2.0)",
            "grid": {"spacing": HEX_SPACING, "radius": HEX_RADIUS},
            "rimPoolRadius": RIM_POOL_RADIUS,
        },
        "cells": cells,
        "close": [is_close(x, y) for x, y in cells],
        "seasons": raw_seasons,
    }

    # Construit la liste des 18 joueurs avec leurs cellules au format creux [idx, a, m, t].
    players_out = []
    for pid, _ in PLAYERS:
        entry = players_acc[pid]
        if entry["shots"] == 0:
            raise RuntimeError(f"Aucun tir trouvé pour {entry['name']} (ID {pid})")
        sparse = sorted(
            [cell_index[qr], a_cnt, m_cnt, t_cnt]
            for qr, (a_cnt, m_cnt, t_cnt) in pool_rim(entry["cells"]).items()
            if a_cnt > 0
        )
        players_out.append(
            {
                "id": entry["id"],
                "name": entry["name"],
                "from": entry["from"],
                "to": entry["to"],
                "shots": entry["shots"],
                "threes": entry["threes"],
                "pct3": round(entry["threes"] / entry["shots"], 4),
                "avgDist": round(entry["dist_sum"] / entry["shots"], 2),
                "fg": round(entry["made"] / entry["shots"], 4),
                "zones": entry["zones"],
                "groups": entry["groups"],
                "c": sparse,
            }
        )

    seasons_size = write_compact_json(OUT_DIR / "seasons.json", seasons_payload)
    players_size = write_compact_json(OUT_DIR / "players.json", {"players": players_out})

    print(f"Doublons supprimés : {total_duplicates}")
    print(f"Cellules actives   : {n_cells}")
    print(f"seasons.json       : {seasons_size / 1024:.1f} KB ({seasons_size} octets)")
    print(f"players.json       : {players_size / 1024:.1f} KB ({players_size} octets)")


if __name__ == "__main__":
    main()
