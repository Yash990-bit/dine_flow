"""AI Menu Extraction Evaluation Runner.

Usage:
  uv run python evals/menu_extraction_eval.py --mode schema-check
"""

import argparse
import json
from pathlib import Path
from app.ai.schemas.extraction import ExtractedMenuDocument


def evaluate_prediction(
    expected: ExtractedMenuDocument,
    predicted: ExtractedMenuDocument,
) -> dict[str, float]:
    exp_items = {
        (c.name.strip().lower(), i.name.strip().lower()): i
        for c in expected.categories
        for i in c.items
    }
    pred_items = {
        (c.name.strip().lower(), i.name.strip().lower()): i
        for c in predicted.categories
        for i in c.items
    }

    total = len(exp_items)
    if total == 0:
        return {"item_name_exact_match": 1.0, "price_exact_match": 1.0}

    name_hits = sum(1 for key in exp_items if key in pred_items)
    price_hits = sum(
        1
        for key, exp_item in exp_items.items()
        if key in pred_items and pred_items[key].price == exp_item.price
    )
    missing_flag_hits = sum(
        1
        for key, exp_item in exp_items.items()
        if exp_item.price is None
        and key in pred_items
        and pred_items[key].needs_review
    )
    missing_total = sum(1 for i in exp_items.values() if i.price is None)

    return {
        "item_name_exact_match": round(name_hits / total, 4),
        "price_exact_match": round(price_hits / total, 4),
        "missing_price_detection": (
            round(missing_flag_hits / missing_total, 4) if missing_total else 1.0
        ),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["schema-check"], default="schema-check")
    args = parser.parse_args()

    dataset_path = Path(__file__).parent / "dataset" / "ground_truth.json"
    cases = json.loads(dataset_path.read_text(encoding="utf-8"))

    valid_count = 0
    for case in cases:
        doc = ExtractedMenuDocument.model_validate(case["expected"])
        metrics = evaluate_prediction(doc, doc)
        valid_count += 1
        print(f"[{args.mode}] {case['id']} ({case['style']}): schema_valid=True metrics={metrics}")

    print(f"Evaluated {valid_count}/{len(cases)} ground-truth fixtures.")


if __name__ == "__main__":
    main()
