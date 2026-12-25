// Written by tools/sync-stock.mjs from Matrix (live). Do not edit:
// change stock in Matrix and publish (./bump-assets.sh runs the sync).
// Keyed by our sku; a number, or { size: count }.
lxApplyStock({
    "SLA": {"M": 2, "XL": 0, "L": 1},
    "AU09282": {"M": 1, "L": 1, "XL": 0},
    "LILX-TOP-CMP-SS-BLK": {"S": 0, "M": 3, "L": 2},
    "LILX-TOP-CMP-SS": {"S": 0, "M": 1, "L": 2},
    "LILX-TOP-CMP-LS": {"S": 0, "M": 0, "L": 1},
    "LILX-TOP-CMP-LS-BLK": {"S": 0, "M": 0, "L": 2, "XL": 0},
    "LILX-BTM-CMP-TIGHTS-BLK": {"S": 0, "M": 0, "L": 0, "XL": 0},
    "LILX-BTM-CMP-SHORTS-BLK": {"S": 0, "M": 0, "L": 0, "XL": 0},
    "LILX-GEN-CREW-PNK": {"42 - 46": 1},
    "LILX-GEN-CREW-LBL": {"42 - 46": 1},
    "LILX-NBA-ELITE-CREW-SOCKS": {"42 - 46": 4},
    "LILX-NBA-ELITE-CREW-SOCKS-SW": {"38 - 41": 0, "42 - 46": 2, "46 - 49": 0},
    "LILX-NBA-ELITE-CREW-SOCKS-WR": {"38 - 41": 0, "42 - 45": 1, "46 - 49": 0},
    "LILX-NBA-ELITE-CREW-SOCKS-WP": {"38 - 41": 0, "42 - 45": 1, "46 - 49": 0},
    "LILX-SOC-CREW-FADE": {"42 - 46": 1},
    "LILX-SOC-CREW-BLU": {"42 - 46": 0},
    "LILX-SOC-CREW-RED": {"42 - 46": 0, "46 - 50": 0},
    "LILX-BAL-EVO-NXT": {"7": 1},
    "LILX-NBA-NIKE-HEADBAND": 1,
    "LILX-NBA-NIKE-WRISTBANDS": 0,
    "LILX-WILSON-ALLIANCE-SERIES-PLATINUM": {"7": 0},
    "LILX-WILSON-NBA-AUTHENTIC-SERIES-INDOOR": {"7": 0},
    "LILX-NBA-NIKE-ELITE-SHOOTING-SLEEVE-WHITE": 0,
    "LILX-NBA-NIKE-ELITE-SHOOTING-SLEEVE-BLACK": 0
});
// Shoes on request: the site price, from Matrix's Shoe watch.
lxApplyPrices({
    "LILX-SHOES-NIKE-KD19-UR": 123.99,
    "LILX-SHOES-ADIDAS-HARDEN-10-RR": 115.99,
    "LILX-SHOES-NIKE-KD19-SE-WL": 169.99,
    "LILX-SHOES-NIKE-JA4-RADAR": 136.99,
    "LILX-SHOES-NIKE-JA-TWELVE-TIME": 104.99,
    "LILX-SHOES-NIKE-SABRINA4-BC": 103.99,
    "LILX-SHOES-PUMA-MB06-SS": 85,
    "LILX-SHOES-PUMA-MB06-OR": 85,
    "LILX-SHOES-ADIDAS-DON8-RG": 139.99,
    "LILX-SHOES-ADIDAS-HARDEN-10-PL": 107.99,
    "LILX-SHOES-PUMA-MB05LO-UB": 77.99,
    "LILX-SHOES-NIKE-KOBEAD-PV": 174.99,
    "LILX-SHOES-NIKE-JA4-BS": 125,
    "LILX-SHOES-ADIDAS-AE3-LR": 95,
    "LILX-SHOES-CONVERSE-SHAILU-SR": 75,
    "LILX-SHOES-NIKE-WITNESS10-BG": 124.99,
    "LILX-SHOES-NIKE-CUTACAD2-BW": 124.99,
    "LILX-SHOES-NIKE-CAITLIN1-CS": 164.99,
    "LILX-SHOES-NIKE-CAITLIN1-IC": 164.99,
    "LILX-SHOES-NIKE-IMMORTALITY5-BV": 75,
    "LILX-SHOES-NIKE-ZFREAK8-BV": 95
});
