// The scenes of the start page. Without this file the page still says everything: it only moves and answers here.
const $ = (query, from = document) => from.querySelector(query);
const $$ = (query, from = document) => [...from.querySelectorAll(query)];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// 1. The shrink. The frame follows the scroll, and its area is to scale: 121 of 578 MB.
{
  const scene = $(".shrink"), size = $(".size b"), video = $("video", scene), pause = $(".pause");
  const before = 578, after = 121;
  let waiting = false, isPaused = false;
  const draw = () => {
    waiting = false;
    const box = scene.getBoundingClientRect(), way = box.height - innerHeight;
    const p = Math.min(1, Math.max(0, -box.top / way * 1.45 - 0.12));
    scene.style.setProperty("--p", p.toFixed(4));
    const side = 1 - (1 - Math.sqrt(after / before)) * p;
    size.textContent = Math.round(before * side * side);
  };
  if (!still) {
    scene.classList.add("live");
    addEventListener("scroll", () => { if (!waiting) { waiting = true; requestAnimationFrame(draw); } }, { passive: true });
    addEventListener("resize", draw);
    draw();
    if (!navigator.connection?.saveData) {
      video.addEventListener("playing", () => { pause.hidden = false; }, { once: true });
      new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && !isPaused) video.play().catch(() => {}); else video.pause();
      }, { rootMargin: "20%" }).observe(scene);
      pause.onclick = () => {
        isPaused = !isPaused;
        pause.setAttribute("aria-label", isPaused ? "Play the video" : "Pause the video");
        pause.classList.toggle("paused", isPaused);
        if (isPaused) video.pause(); else video.play().catch(() => {});
      };
    }
  }
}

// 2. Four shots: the chosen one is in front. Keep This One moves the others to the Bin, and Undo brings them back.
{
  const scene = $(".shots"), shots = $$(".fan .photo"), chip = $(".chip"), strip = $(".strip"), result = $(".result", scene);
  const [all, one, undo] = $$(".answers button", scene);
  const best = 1, places = [[13, 14, -9], [-9, -11, -11], [7, -7, 4.5]];
  let chosen = best, answer = null;
  const thumbs = shots.map((shot, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", `Shot ${index + 1}${index === best ? ", the best one" : ""}`);
    button.onclick = () => { chosen = index; draw(); };
    strip.append(button);
    return button;
  });
  // The small pictures are the same files, so they wait until the large ones are wanted.
  new IntersectionObserver(([entry], watcher) => {
    if (!entry.isIntersecting) return;
    thumbs.forEach((thumb, index) => { thumb.style.backgroundImage = `url(${shots[index].src})`; });
    watcher.disconnect();
  }, { rootMargin: "600px" }).observe(strip);
  const draw = () => {
    let place = 0;
    shots.forEach((shot, index) => {
      const isFront = index === chosen, [dx, turn, dy] = isFront ? [0, 0, 0] : places[place++];
      shot.style.cssText = `--dx:${dx}%;--dy:${dy}%;--turn:${turn}deg;--scale:${isFront ? 1 : .82};--light:${isFront ? 1 : .5};z-index:${isFront ? 5 : place}`;
      shot.classList.toggle("gone", answer === "one" && !isFront);
      thumbs[index].setAttribute("aria-pressed", isFront);
      thumbs[index].disabled = answer === "one" && !isFront;
    });
    chip.hidden = chosen !== best;
    all.hidden = one.hidden = answer !== null;
    undo.hidden = answer === null;
    result.textContent = answer === "one" ? "3 shots are in the Bin. Photos is unchanged." : answer === "all" ? "All four stay." : "Nothing is selected for you.";
  };
  const set = (value, focus) => { answer = value; draw(); focus.focus({ preventScroll: true }); };
  all.onclick = () => set("all", undo);
  one.onclick = () => set("one", undo);
  undo.onclick = () => set(null, one);
  draw();
}

// 3. Quick review with six real cards. A drag to the side answers, and so do the buttons.
{
  const scene = $(".swipe"), stack = $(".cards"), result = $(".result", scene), buttons = $$(".answers button", scene);
  const photos = [["2438", "Sunset on wet sand"], ["2542", "Leaves, blurred by motion"], ["2417", "Orange umbrellas on a beach"], ["2275", "A passing train, blurred"], ["2479", "Three peaks above pink flowers"], ["2378", "A green shoreline from above"]];
  const words = { keep: "Kept", bin: "In the Bin", later: "Left for later" };
  let cards = [], count, isVisible = false;
  const settle = () => cards.forEach((card, index) => {
    card.style.transform = `translateY(${-index * 6.2}%) scale(${1 - index * .055})`;
    card.style.opacity = index > 2 ? 0 : 1;
    card.style.zIndex = 10 - index;
    card.toggleAttribute("aria-hidden", index > 0);
    if (isVisible && index < 3) card.style.backgroundImage = `url(/img/card-${card.dataset.photo}.avif)`;
  });
  const start = () => {
    count = { keep: 0, bin: 0, later: 0 };
    stack.textContent = "";
    cards = photos.map(([photo, label]) => {
      const card = document.createElement("div");
      card.className = "photo";
      card.dataset.photo = photo;
      card.setAttribute("role", "img");
      card.setAttribute("aria-label", label);
      for (const [name, text] of [["yes", "Keep"], ["no", "Move to Bin"]]) {
        const tag = document.createElement("span");
        tag.className = name; tag.textContent = text;
        card.append(tag);
      }
      stack.append(card);
      hold(card);
      return card;
    });
    settle();
  };
  const choose = answer => {
    if (!cards.length) { start(); label(); result.textContent = "Drag the photo, or use the buttons."; return; }
    const card = cards.shift();
    count[answer]++;
    card.classList.remove("held");
    card.style.transform = { keep: "translateX(130%) rotate(14deg)", bin: "translateX(-130%) rotate(-14deg)", later: "translateY(-60%) scale(.8)" }[answer];
    card.style.opacity = 0;
    setTimeout(() => card.remove(), 500);
    settle();
    label();
    result.textContent = cards.length ? `${words[answer]}. ${plural(cards.length, "photo")} to go.`
      : `Kept ${count.keep}, ${count.bin} in the Bin, ${count.later} for later. Photos is unchanged.`;
  };
  const label = () => {
    buttons.forEach(button => { button.hidden = !cards.length && button.dataset.do !== "keep"; });
    buttons[2].textContent = cards.length ? "Keep" : "Start again";
  };
  const hold = card => {
    let from = null, moved = 0;
    const mark = () => {
      $(".yes", card).style.opacity = Math.min(1, Math.max(0, moved / 70));
      $(".no", card).style.opacity = Math.min(1, Math.max(0, -moved / 70));
    };
    card.onpointerdown = event => {
      if (card !== cards[0] || event.button) return;
      from = event.clientX; moved = 0;
      card.setPointerCapture(event.pointerId);
      card.classList.add("held");
    };
    card.onpointermove = event => {
      if (from === null) return;
      moved = event.clientX - from;
      card.style.transform = `translateX(${moved}px) rotate(${moved / 24}deg)`;
      mark();
    };
    const release = isDone => {
      if (from === null) return;
      from = null;
      card.classList.remove("held");
      if (isDone && Math.abs(moved) > 90) return choose(moved > 0 ? "keep" : "bin");
      moved = 0; mark(); settle();
    };
    card.onpointerup = () => release(true);
    card.onpointercancel = () => release(false);
  };
  buttons.forEach(button => { button.onclick = () => choose(button.dataset.do); });
  start();
  new IntersectionObserver(([entry], watcher) => {
    if (entry.isIntersecting) { isVisible = true; settle(); watcher.disconnect(); }
  }, { rootMargin: "800px" }).observe(stack);
}

// 4. Search in six made-up screenshots. Every typed word has to be on the screenshot.
{
  const scene = $(".find"), field = $("#word"), result = $(".result", scene), screens = $$(".screens .photo");
  screens.forEach((screen, index) => {
    screen.style.cssText = `--i:${index};--turn:${[-9, 5, -4, 7, -6, 8][index]}deg;--drop:${[6, 0, 9, 2, 10, 4][index]}`;
  });
  const search = () => {
    const words = field.value.toLowerCase().split(/\s+/).filter(Boolean);
    const found = screens.filter(screen => words.length && words.every(word => screen.dataset.text.includes(word)));
    for (const screen of screens) {
      screen.classList.toggle("hit", found.includes(screen));
      screen.classList.toggle("many", found.length > 1 && found.includes(screen));
    }
    result.textContent = !words.length ? "Type a word." : found.length ? `Found in ${plural(found.length, "screenshot")}.` : "Not on any of these six.";
  };
  field.oninput = search;
  $$(".tries button").forEach(button => { button.onclick = () => { field.value = button.textContent; search(); }; });
  search();
}

// 5. Send: what is in the copy with the switch on and off.
{
  const place = $(".place");
  $(".switch input").onchange = event => { place.textContent = event.target.checked ? "No location found" : "37.0809, −8.6689"; };
}
