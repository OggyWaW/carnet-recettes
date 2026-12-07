"""Test de bout en bout sur le build de production (vite preview).

Usage : npm run build ; python e2e/smoke.py
Prérequis : pip install playwright ; python -m playwright install chromium

Parcours : créer une recette (2 ingrédients Ciqual, une étape minutée, une photo de 4000×3000),
vérifier les kcal, passer à 2 parts, ajouter aux courses, mode cuisine, Frigo, Semaine,
recharger hors ligne, puis supprimer la recette.
"""

import base64
import re
import socket
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PORT = 4173
BASE = f"http://localhost:{PORT}/carnet-recettes/"
NAME = "Omelette e2e"


def wait_port(port: int, timeout: float = 30) -> None:
    end = time.time() + timeout
    while time.time() < end:
        try:
            with socket.create_connection(("localhost", port), timeout=1):
                return
        except OSError:
            time.sleep(0.3)
    raise RuntimeError(f"Serveur absent sur le port {port}")


def stop(proc: subprocess.Popen) -> None:
    # npm lance node dans un sous-processus : arrêter tout l'arbre (Windows et Unix).
    if sys.platform == "win32":
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(proc.pid)], capture_output=True)
    else:
        proc.terminate()


def big_jpeg(page: Page) -> bytes:
    """Photo de téléphone simulée : 4000×3000, générée dans le navigateur."""
    data_url = page.evaluate(
        """() => {
          const c = document.createElement('canvas'); c.width = 4000; c.height = 3000
          const g = c.getContext('2d')
          const grad = g.createLinearGradient(0, 0, 4000, 3000)
          grad.addColorStop(0, '#F2B84B'); grad.addColorStop(1, '#2F6B4F')
          g.fillStyle = grad; g.fillRect(0, 0, 4000, 3000)
          return c.toDataURL('image/jpeg', 0.95)
        }"""
    )
    return base64.b64decode(data_url.split(",", 1)[1])


def add_ingredient(page: Page, query: str, option: re.Pattern) -> None:
    page.get_by_role("combobox", name="Ajouter un ingrédient").fill(query)
    page.get_by_role("option", name=option).first.click()


def run(page: Page) -> None:
    errors: list[str] = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(BASE)
    expect(page.get_by_role("heading", name="Mes recettes")).to_be_visible()

    # Création
    page.get_by_role("main").get_by_role("link", name="Ajouter une recette").click()
    page.get_by_label("Nom", exact=True).fill(NAME)
    add_ingredient(page, "oeuf", re.compile(r"^(Œ|Oe)uf", re.I))  # Ciqual écrit « Oeuf »
    add_ingredient(page, "beurre", re.compile(r"^Beurre", re.I))
    expect(page.get_by_role("group", name=re.compile(r"^Ingrédient : "))).to_have_count(2)
    page.get_by_role("button", name="Ajouter une étape").click()
    page.get_by_label("Étape 1", exact=True).fill("Battre les œufs et cuire au beurre.")
    page.get_by_label("Minuteur de l’étape 1 (min)").fill("1")

    page.locator('input[type="file"]').set_input_files(
        {"name": "photo.jpg", "mimeType": "image/jpeg", "buffer": big_jpeg(page)}
    )
    preview = page.get_by_role("img", name="Photo du plat")
    expect(preview).to_be_visible()
    size = preview.evaluate("img => img.decode().then(() => [img.naturalWidth, img.naturalHeight])")
    assert size == [1600, 1200], f"photo non redimensionnée : {size}"

    page.get_by_role("button", name="Enregistrer").click()

    # Fiche, kcal et portions
    expect(page.get_by_role("heading", level=1, name=NAME)).to_be_visible()
    expect(page.get_by_role("img", name=f"Photo : {NAME}")).to_be_visible()
    per_serving = page.get_by_test_id("kcal-per-serving")
    expect(per_serving).to_have_text(re.compile(r"[1-9]\d*"))
    kcal = int(re.search(r"\d+", per_serving.inner_text()).group())
    page.get_by_role("button", name="Une part de moins").click()
    page.get_by_role("button", name="Une part de moins").click()
    expect(page.get_by_test_id("servings")).to_have_text("2")
    expect(page.get_by_test_id("kcal-total")).to_contain_text("pour 2 parts")
    expect(per_serving).to_contain_text(str(kcal))

    # Courses
    page.get_by_role("button", name="Ajouter aux courses").click()
    expect(page.get_by_text("Ajoutée aux courses pour 2 parts.")).to_be_visible()

    # Mode cuisine
    page.get_by_role("link", name="Mode cuisine").click()
    expect(page.get_by_text("Étape 1 sur 1")).to_be_visible()
    expect(page.get_by_test_id("clock")).to_have_text("01:00")
    page.get_by_role("button", name="Terminer").click()
    expect(page.get_by_role("heading", level=1, name=NAME)).to_be_visible()
    expect(page.get_by_test_id("servings")).to_have_text("2")

    # Retour : la recette créée depuis Mes recettes y apparaît ; le Catalogue reste vide.
    page.get_by_role("button", name="Retour").click()
    expect(page.get_by_role("heading", name="Mes recettes")).to_be_visible()
    expect(page.get_by_text(NAME)).to_be_visible()
    page.get_by_role("link", name="Catalogue").click()
    expect(page.get_by_text("Le catalogue est vide.", exact=False)).to_be_visible()

    # Frigo : l'œuf de la recette créée la fait sortir dans « Dans mes recettes ».
    page.get_by_role("link", name="Frigo").click()
    page.get_by_role("combobox", name="Ajouter un aliment").fill("oeuf")
    page.get_by_role("option").first.click()
    expect(page.get_by_role("region", name="Dans mes recettes").get_by_text(NAME)).to_be_visible()
    page.get_by_role("button", name="Retour").click()
    expect(page.get_by_role("heading", name="Catalogue")).to_be_visible()

    # Semaine : la recette planifiée ce soir part aux courses ; « Planifier » s'ouvre depuis sa fiche.
    page.get_by_role("link", name="Semaine").click()
    today = page.locator('[aria-current="date"]')
    today.get_by_role("button", name=re.compile(r"^Ajouter une recette à .* soir$")).click()
    picker = page.get_by_role("dialog")
    picker.get_by_role("button", name=NAME).click()
    picker.get_by_role("button", name="Ajouter").click()
    planned = today.get_by_role("link", name=re.compile(f"^{NAME} · "))
    expect(planned).to_be_visible()
    page.get_by_role("button", name="Envoyer la semaine aux courses").click()
    expect(page.get_by_text("1 recette envoyée aux courses.")).to_be_visible()
    planned.click()
    page.get_by_role("button", name="Planifier").click()
    expect(page.get_by_role("dialog", name=f"Planifier {NAME}")).to_be_visible()
    page.get_by_role("button", name="Annuler").click()
    expect(page.get_by_role("dialog")).to_have_count(0)

    page.goto(BASE + "#/courses")
    expect(page.get_by_role("link", name=NAME)).to_be_visible()
    expect(page.get_by_role("checkbox", name=re.compile(r"^(Œ|Oe)uf"))).to_be_visible()

    # Hors ligne : le service worker sert l'app et la table Ciqual
    page.evaluate("navigator.serviceWorker.ready.then(() => true)")
    page.reload()  # la page est maintenant contrôlée par le service worker
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    page.context.set_offline(True)
    page.goto(BASE)
    expect(page.get_by_role("heading", name="Mes recettes")).to_be_visible()
    expect(page.get_by_text(NAME)).to_be_visible()
    page.goto(BASE + "#/nouvelle")
    page.get_by_role("combobox", name="Ajouter un ingrédient").fill("epinard")
    expect(page.get_by_role("option", name=re.compile(r"^Épinard", re.I)).first).to_be_visible()
    page.context.set_offline(False)

    # Suppression
    page.goto(BASE)
    page.get_by_text(NAME).click()
    page.get_by_role("link", name="Modifier la recette").click()
    page.get_by_role("button", name="Supprimer la recette").click()
    page.get_by_role("button", name="Oui, supprimer").click()
    expect(page.get_by_text("Aucune recette validée. Teste une recette du Catalogue ou ajoute la tienne.")).to_be_visible()

    # Hors ligne, les polices Google ne se chargent pas : erreurs réseau attendues, pas d'erreur de l'app.
    app_errors = [e for e in errors if "ERR_INTERNET_DISCONNECTED" not in e and "Failed to load resource" not in e]
    assert not app_errors, f"erreurs dans la console : {app_errors}"


def main() -> None:
    server = subprocess.Popen(
        f"npm run preview -- --port {PORT} --strictPort",
        cwd=ROOT,
        shell=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        wait_port(PORT)
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(viewport={"width": 390, "height": 844}, locale="fr-FR")
            page = context.new_page()
            page.set_default_timeout(10_000)
            try:
                run(page)
            except Exception:
                page.screenshot(path=str(ROOT / "e2e" / "failure.png"), full_page=True)
                raise
            finally:
                browser.close()
        print("OK : parcours complet réussi")
    finally:
        stop(server)


if __name__ == "__main__":
    main()
