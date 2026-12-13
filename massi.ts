import hello from "./massi.webp";
import search from "./massi-search.webp";

export function setupMassi(snapshot) {
  const launcher = document.querySelector<HTMLButtonElement>("#askMassi")!;
  launcher.querySelector("img")!.src = hello;
  const panel = document.createElement("dialog");
  panel.id = "massi";
  panel.setAttribute("aria-labelledby", "massiTitle");
  panel.innerHTML = `
    <div class="m-top">
      <img width="66" alt="">
      <div><strong id="massiTitle">Massi</strong><br><small data-en="Studio assistant · 1800">Assistant du studio · 1800</small></div>
      <button data-en="Clear">Effacer</button><button aria-label="Fermer / Close">✕</button>
    </div>
    <div role="log" tabindex="0">
      <div class="m-intro"><img width="132" alt=""><div data-en="Hi, I’m Massi! Check your main part here or ask me about the studio.">Bonjour, je suis Massi ! Vérifie ta pièce principale ici ou pose-moi une question sur le studio.</div></div>
    </div>
    <div class="m-options">
      <button data-en="Does it fit?">Ça rentre ?</button>
      <button data-en="Orientation">Orientation</button>
      <button data-en="Cost & time">Coût et durée</button>
    </div>
    <form><input required maxlength="800" autocomplete="off"><button class="primary" data-en="Send">Envoyer</button></form>
    <small data-en="Shortcuts work locally. Sending a question shares typed messages and AI replies with OpenRouter and its providers. Keep sensitive data out. Verify answers.">Raccourcis locaux. L’envoi partage tes messages saisis et les réponses IA avec OpenRouter et ses fournisseurs. Évite les données sensibles. Vérifie les réponses.</small>`;
  document.body.append(panel);
  const [avatar, welcome] = panel.querySelectorAll("img");
  avatar.src = welcome.src = hello;
  const [clear, close, ...buttons] = panel.querySelectorAll("button");
  const log = panel.querySelector<HTMLElement>("[role=log]")!;
  const input = panel.querySelector("input")!;
  const form = panel.querySelector("form")!;
  const tr = (fr: string, en: string) =>
    document.documentElement.lang === "en" ? en : fr;
  const history: string[] = [];
  let pending: AbortController | undefined;
  launcher.onclick = () => {
    input.placeholder = tr("Ta question à Massi…", "Ask Massi…");
    input.setAttribute("aria-label", input.placeholder);
    panel.showModal();
    log.scrollTop = log.scrollHeight;
  };
  close.onclick = () => panel.close();
  function busy(value: boolean) {
    avatar.src = value ? search : hello;
    for (const button of buttons) button.disabled = value;
    input.readOnly = value;
  }
  clear.onclick = () => {
    pending?.abort();
    pending = undefined;
    busy(false);
    history.length = 0;
    log.querySelectorAll("p").forEach((el) => el.remove());
    input.value = "";
    input.focus();
  };
  function say(text: string, user = false) {
    const p = document.createElement("p");
    p.className = user ? "m-user" : "m-reply";
    p.textContent = text;
    log.append(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }
  function local(i: number) {
    const data = snapshot();
    if (!data)
      return tr(
        "Charge une pièce et vérifie les valeurs saisies.",
        "Load a part and check your inputs.",
      );
    const { quote: q, quantity, placements } = data;
    if (i === 0)
      return (
        q.dimensions.map((n) => +n.toFixed(2)).join(" × ") +
        " mm\n" +
        (q.fits
          ? tr(
              "Oui, son gabarit tient dans le volume de 1 450 × 1 110 × 1 800 mm. Vérifie aussi le placement sur le plateau.",
              "Yes, it fits the 1,450 × 1,110 × 1,800 mm envelope. Check bed placement too.",
            )
          : tr(
              `Hors volume. Découpe indicative en ${q.parts} parties. Essaie une autre orientation ou « Taille maximale » pour redimensionner.`,
              `Outside the envelope. Estimated split into ${q.parts} parts. Try a different orientation or Fit to chamber.`,
            ))
      );
    if (i === 1) {
      const best = placements.sort(
        (a, b) => a.parts - b.parts || b.maxHeight - b.maxHeight,
      )[0];
      const h = Math.floor(best.maxHeight);
      return tr(
        `Essaie ${best.axis} parmi les six orientations. À cette échelle, le studio estime ${best.parts} bloc(s). Hauteur maximale dans cette position : ${h} mm. Vérifie la stabilité séparément.`,
        `Try ${best.axis} among the six orientations. Estimated blocks at this scale: ${best.parts}. Maximum height in this position: ${h} mm. Check stability separately.`,
      );
    }
    return (
      tr("Estimation pour la pièce principale", "Main part estimate") +
      " × " +
      quantity +
      "\n" +
      Math.round(q.total) +
      " € · " +
      (q.kg * quantity).toFixed(2) +
      " kg · " +
      (q.hours * quantity).toFixed(2) +
      " h\n" +
      tr(
        "Avec les tarifs du studio, hors copies du plateau, assemblage et taxes.",
        "Using studio rates, excluding bed copies, assembly and taxes.",
      )
    );
  }
  panel.querySelectorAll<HTMLButtonElement>(".m-options button").forEach(
    (btn, i) =>
      (btn.onclick = () => {
        say(btn.textContent!, true);
        say(local(i));
      }),
  );
  form.onsubmit = async (e) => {
    e.preventDefault();
    const question = input.value.trim();
    if (!question || pending) return;
    say(question, true);
    input.value = "";
    if (
      /\b(formats?|file types?|extensions?|g-?code)\b/i.test(question) &&
      /fichier|file|import|studio|load|charg|accept|support|compat|open|ouvrir|g-?code/i.test(
        question,
      )
    ) {
      say(
        tr(
          "Le studio accepte uniquement les fichiers STL et OBJ en millimètres, jusqu’à 60 Mo par fichier. Utilise le bouton ↑ STL / OBJ ou glisse le fichier sur le plateau.",
          "The studio only accepts STL and OBJ files in millimetres, up to 60 MB per file. Use ↑ STL / OBJ or drop your file on the bed.",
        ),
      );
      return;
    }
    const controller = (pending = new AbortController());
    busy(true);
    const wait = say(tr("Massi réfléchit…", "Massi is thinking…"));
    const timer = setTimeout(() => controller.abort(), 32000);
    try {
      const response = await fetch(
        "https://massivit-massi.vercel.app/api/chat",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            lang: document.documentElement.lang,
            messages: [...history.slice(-6), question],
          }),
        },
      );
      if (!response.ok) throw Error();
      const { answer } = await response.json();
      if (pending !== controller) return;
      history.push(question, answer);
      say(answer);
    } catch {
      if (pending !== controller) return;
      input.value = question;
      say(
        tr(
          "IA indisponible. Réessaie dans un instant ou utilise les raccourcis locaux.",
          "AI unavailable. Try again shortly or use the local shortcuts.",
        ),
      );
    } finally {
      clearTimeout(timer);
      wait.remove();
      if (pending === controller) {
        pending = undefined;
        busy(false);
      }
    }
  };
}
