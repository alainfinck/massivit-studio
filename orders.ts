import land from "./land.json";
import { nearby, shops, type Point } from "./network";
import massi from "./massi.webp";

export function setupOrders(snapshot) {
  const button = document.getElementById("orderPrint")!;
  const dialog = document.createElement("dialog");
  dialog.id = "orders";
  dialog.setAttribute("aria-labelledby", "orderTitle");
  document.body.append(dialog);
  const tr = (en: string, fr: string) =>
    document.documentElement.lang === "en" ? en : fr;
  const find = (id: string) => dialog.querySelector<HTMLElement>("#" + id)!;
  let request = 0;
  dialog.onclose = () => {
    request++;
    dialog.replaceChildren();
  };
  button.onclick = () => {
    const data = snapshot();
    if (!data) {
      document
        .querySelector<HTMLInputElement>("aside input:invalid")
        ?.reportValidity();
      return;
    }
    const { quote: q, quantity } = data;
    const name = document.getElementById("name")!.textContent!;
    const total = new Intl.NumberFormat(document.documentElement.lang, {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    }).format(q.total);
    const dims = q.dimensions.map(Math.round).join(" × ") + " mm";
    dialog.innerHTML = `
      <div class="order-head"><div><b>MASSIVIT 1800　/　${tr("DEMO", "DÉMO")}</b>
      <h2 id="orderTitle">${tr("Find a print studio", "Trouver un imprimeur")}</h2></div>
      <button id="exitOrder" aria-label="Close / Fermer">✕</button></div>
      <div class="order-grid">
        <div class="order-world">
          <div class="order-controls"><button id="locate">◎　${tr("Use my location", "Ma position")}</button>
          <select id="originCity" aria-label="Starting city / Ville de départ"><option value="">${tr("Choose a starting city", "Choisir une ville de départ")}</option></select></div>
          <div id="geoStatus" role="status"></div>
          <div class="map-frame"><div id="atlas"><div id="earth">
          <svg viewBox="0 0 3600 1800" aria-hidden="true"><path fill-rule="evenodd" d="${land}"/></svg>
          <i hidden id="originPin"></i></div></div>
          <div class="zoom"><button id="zoomIn" aria-label="Zoom in / Agrandir">+</button><button id="zoomOut" aria-label="Zoom out / Réduire">−</button></div></div>
          <div class="map-key"><span>●　${shops.length} ${tr("demo studios", "ateliers de démo")}</span><span>◆　${tr("Your location", "Ta position")}</span><small>Natural Earth</small></div>
        </div>
        <div class="order-summary">
          <b>${tr("PRINT STUDIO", "IMPRIMEUR")}</b>
          <select id="shopList" aria-label="Print studio / Imprimeur"></select>
          <div id="shopName"></div><small id="shopInfo"></small>
          <hr><b>${tr("MAIN PART ONLY", "PIÈCE PRINCIPALE")}</b>
          <div id="orderPart"></div><small>${dims} · ${q.parts} ${q.parts === 1 ? "section" : "sections"}</small>
          <div class="order-price">${tr("Est. excl. tax", "Estimation HT")}<strong>${total}</strong></div>
          <small>${tr("Studio estimate. Shipping and assembly excluded.", "Estimation du studio, hors livraison et assemblage.")}</small>
          <button class="primary" id="confirmOrder">${tr("Simulate order →", "Simuler la commande →")}</button>
          <small>${tr("Demo only. No file transfer, payment or real order.", "Démo sans transfert de fichier, paiement ni commande réelle.")}</small>
        </div>
      </div>`;
    find("orderPart").textContent = quantity + " × " + name;
    find("exitOrder").onclick = () => dialog.close();
    const list = find("shopList") as HTMLSelectElement,
      cities = find("originCity") as HTMLSelectElement;
    const earth = find("earth"),
      atlas = find("atlas"),
      pin = find("originPin");
    let point: Point | undefined,
      selected = 0,
      zoom = 1;
    const status = find("geoStatus");
    function position(el: HTMLElement, lat: number, lon: number) {
      el.style.left = (lon + 180) / 3.6 + "%";
      el.style.top = (90 - lat) / 1.8 + "%";
    }
    function center() {
      const [, , lat, lon] = shops[selected];
      atlas.scrollLeft =
        ((180 + lon) / 360) * earth.clientWidth - atlas.clientWidth / 2;
      atlas.scrollTop =
        ((90 - lat) / 180) * earth.clientHeight - atlas.clientHeight / 2;
    }
    function resize(n: number) {
      zoom = n;
      earth.style.width = zoom * 100 + "%";
      (find("zoomIn") as HTMLButtonElement).disabled = zoom === 8;
      (find("zoomOut") as HTMLButtonElement).disabled = zoom === 1;
      center();
    }
    find("zoomIn").onclick = () => resize(zoom * 2);
    find("zoomOut").onclick = () => resize(zoom / 2);
    const markers = shops.map(([city, studio, lat, lon], i) => {
      const marker = document.createElement("button");
      marker.className = "shop-pin";
      marker.title = city + " · " + studio;
      marker.setAttribute("aria-label", marker.title);
      position(marker, lat, lon);
      marker.onclick = () => select(i);
      earth.append(marker);
      return marker;
    });
    function select(id: number) {
      selected = id;
      list.value = String(id);
      markers.forEach((m, i) =>
        m.setAttribute("aria-pressed", String(i === id)),
      );
      const [city, studio] = shops[id];
      find("shopName").textContent = studio + " · " + city;
      find("shopInfo").textContent =
        "Massivit 1800" +
        (point && list.selectedIndex === 0
          ? tr(" · Nearest studio", " · Atelier le plus proche")
          : "");
      center();
    }
    list.onchange = () => select(Number(list.value));
    function rank(origin?: Point) {
      point = origin;
      pin.hidden = !origin;
      if (origin) position(pin, ...origin);
      const rows = nearby(origin);
      list.replaceChildren(
        ...rows.map(
          ({ shop, id, km }) =>
            new Option(
              shop[0] +
                " · " +
                shop[1] +
                (km === undefined ? "" : " · " + Math.round(km) + " km"),
              String(id),
            ),
        ),
      );
      select(origin ? rows[0].id : selected);
    }
    for (const { shop, id } of nearby())
      cities.add(new Option(shop[0], String(id)));
    cities.onchange = () => {
      request++;
      if (!cities.value) {
        rank();
        status.textContent = "";
        return;
      }
      const [, , lat, lon] = shops[Number(cities.value)];
      rank([lat, lon]);
      status.textContent = tr(
        "Straight-line distances from the selected location.",
        "Distances à vol d’oiseau depuis le lieu choisi.",
      );
    };
    find("locate").onclick = () => {
      const token = ++request;
      const active = () => dialog.open && token === request;
      const fail = () => {
        if (active())
          status.textContent = tr(
            "Location unavailable. Choose a starting city.",
            "Position indisponible. Choisis une ville de départ.",
          );
      };
      if (!navigator.geolocation) return fail();
      status.textContent = tr(
        "Finding nearby studios…",
        "Recherche des ateliers proches…",
      );
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (!active()) return;
          cities.value = "";
          rank([coords.latitude, coords.longitude]);
          status.textContent = tr(
            "Sorted by straight-line distance from your device.",
            "Tri par distance à vol d’oiseau depuis ta position.",
          );
        },
        fail,
        { timeout: 10000, maximumAge: 0 },
      );
    };
    find("confirmOrder").onclick = () => {
      request++;
      find("orderTitle").textContent = tr(
        "Order simulated",
        "Commande simulée",
      );
      const grid = dialog.querySelector<HTMLElement>(".order-grid")!;
      grid.className = "order-done";
      grid.innerHTML = `<img width="130" alt="Massi"><h3></h3><div></div><p>${tr("Simulation complete. No order was sent, no file was shared and no payment was taken.", "Simulation terminée. Aucun envoi de commande, transfert de fichier ou paiement.")}</p><button class="primary">${tr("Back to studio", "Retour au studio")}</button>`;
      grid.querySelector("img")!.src = massi;
      grid.querySelector("h3")!.textContent =
        shops[selected][1] + " · " + shops[selected][0];
      grid.querySelector("div")!.textContent =
        quantity + " × " + name + " · " + dims + " · " + total;
      const done = grid.querySelector("button")!;
      done.onclick = () => dialog.close();
      done.focus();
    };
    dialog.showModal();
    rank();
    resize(1);
  };
}
