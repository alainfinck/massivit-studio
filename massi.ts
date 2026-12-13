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
      <div><strong id="massiTitle">Massi</strong><small data-en="Studio assistant">Assistant du studio</small></div>
      <button class="m-clear" data-en="Clear">Effacer</button>
      <button class="m-min" aria-label="Minimize / Réduire">−</button>
      <button class="m-close" aria-label="Close / Fermer">×</button>
    </div>
    <div role="log" tabindex="0" aria-label="Massi">
      <div class="m-intro m-reply"><strong data-en="Hi, I’m Massi!">Salut, je suis Massi !</strong><div data-en="What would you like to check on your part? Pick a shortcut or ask me a question.">Que veux-tu vérifier sur ta pièce ? Choisis un raccourci ou pose-moi une question.</div></div>
    </div>
    <div class="m-stage">
      <img alt="Massi">
      <div class="m-options">
        <button><svg viewBox="0 0 24 24"><path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><rect x="8" y="8" width="8" height="8" rx="1"/></svg><span data-en="Does it fit?">Ça rentre ?</span></button>
        <button><svg viewBox="0 0 24 24"><path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/></svg><span data-en="Orientation">Orientation</span></button>
        <button><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg><span data-en="Cost & time">Coût et durée</span></button>
      </div>
    </div>
    <form><textarea rows="1" required maxlength="800" autocomplete="off"></textarea><button class="primary" aria-label="Send / Envoyer"><svg viewBox="0 0 24 24"><path d="M12 20V4m-7 7 7-7 7 7"/></svg></button></form>
    <small data-en="Shortcuts stay local. Chat goes to OpenRouter and its providers. Avoid sensitive data. Verify AI answers.">Raccourcis locaux. Chat transmis à OpenRouter et ses fournisseurs. Évite les données sensibles. Vérifie les réponses.</small>`;
  const mini = document.createElement("button");
  mini.id = "massiMini";
  mini.hidden = true;
  mini.innerHTML = '<img width="48" alt=""> Massi ↗';
  mini.querySelector("img")!.src = hello;
  document.body.append(panel, mini);
  const avatar = panel.querySelector("img")!;
  avatar.src = hello;
  const [clear, minimize, close, ...buttons] = panel.querySelectorAll("button");
  const log = panel.querySelector<HTMLElement>("[role=log]")!;
  const input = panel.querySelector("textarea")!;
  const form = panel.querySelector("form")!;
  const tr = (fr: string, en: string) =>
    document.documentElement.lang === "en" ? en : fr;
  const history: string[] = [];
  let pending: AbortController | undefined;
  function setLanguage() {
    input.placeholder = tr("Ta question à Massi…", "Ask Massi…");
    input.setAttribute("aria-label", input.placeholder);
  }
  document.getElementById("lang")!.addEventListener("click", setLanguage);
  const tip = document.getElementById("massiTip")!;
  function expanded(open: boolean) {
    for (const button of [launcher, tip, mini]) {
      button.setAttribute("aria-controls", "massi");
      button.setAttribute("aria-expanded", String(open));
    }
  }
  // Keep the composer above the on-screen keyboard on touch devices.
  function fitViewport() {
    const viewport = window.visualViewport;
    if (!viewport || !matchMedia("(pointer:coarse)").matches) return;
    panel.classList.toggle("compact", viewport.height < 500);
    panel.style.setProperty("--chat-height", viewport.height + "px");
    panel.style.setProperty(
      "--keyboard",
      Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + "px",
    );
  }
  window.visualViewport?.addEventListener("resize", fitViewport);
  window.visualViewport?.addEventListener("scroll", fitViewport);
  expanded(false);
  launcher.onclick = mini.onclick = () => {
    mini.hidden = true;
    setLanguage();
    fitViewport();
    if (!panel.open) panel.show();
    expanded(true);
    log.scrollTop = log.scrollHeight;
    if (matchMedia("(pointer:fine)").matches)
      input.focus({ preventScroll: true });
  };
  function hide(reduce: boolean) {
    panel.close();
    expanded(false);
    mini.hidden = !reduce;
    if (reduce) mini.focus({ preventScroll: true });
  }
  close.onclick = () => hide(false);
  minimize.onclick = () => hide(true);
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      panel.open &&
      !document.querySelector("dialog:modal") &&
      !document.fullscreenElement
    )
      hide(false);
  });
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit();
    }
  };
  function busy(value: boolean) {
    panel.classList.toggle("thinking", value);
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
    log.scrollTop = Math.min(
      log.scrollHeight - log.clientHeight,
      p.offsetTop - 8,
    );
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
      data.amount(q.total) +
      " € · " +
      data.amount(q.kg * quantity) +
      " kg · " +
      data.amount(q.hours * quantity) +
      " h\n" +
      (data.supportNote ? data.supportNote + "\n" : "") +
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
    wait.classList.add("m-wait");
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
      wait.remove();
      history.push(question, answer);
      say(answer);
    } catch {
      if (pending !== controller) return;
      wait.remove();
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
