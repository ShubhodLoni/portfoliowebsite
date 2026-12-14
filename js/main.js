(() => {
    "use strict";

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canHover = window.matchMedia("(hover: hover)").matches;

    /* ---------- Footer year ---------- */
    const year = document.getElementById("year");
    if (year) year.textContent = new Date().getFullYear();

    /* ---------- Sticky header state ---------- */
    const header = document.querySelector(".site-header");
    const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    /* ---------- Mobile menu ---------- */
    const toggle = document.querySelector(".nav__toggle");
    const menu = document.getElementById("nav-menu");
    const toggleLabel = toggle.querySelector(".sr-only");

    const setMenu = (open) => {
        toggle.setAttribute("aria-expanded", String(open));
        toggleLabel.textContent = open ? "Close menu" : "Open menu";
        menu.classList.toggle("is-open", open);
    };

    toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
    menu.addEventListener("click", (e) => {
        if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && menu.classList.contains("is-open")) {
            setMenu(false);
            toggle.focus();
        }
    });
    document.addEventListener("click", (e) => {
        if (menu.classList.contains("is-open") && !e.target.closest(".nav")) setMenu(false);
    });
    window.matchMedia("(min-width: 861px)").addEventListener("change", (e) => {
        if (e.matches) setMenu(false);
    });

    /* ---------- Active section in nav ---------- */
    const links = new Map(
        [...document.querySelectorAll(".nav__link")].map((a) => [a.getAttribute("href").slice(1), a])
    );
    const sectionObserver = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                links.forEach((a) => a.removeAttribute("aria-current"));
                links.get(entry.target.id)?.setAttribute("aria-current", "true");
            });
        },
        { rootMargin: "-45% 0px -50% 0px" }
    );
    links.forEach((_, id) => {
        const section = document.getElementById(id);
        if (section) sectionObserver.observe(section);
    });

    /* ---------- Scroll reveal ---------- */
    const reveals = document.querySelectorAll(".reveal");
    if (reduceMotion || !("IntersectionObserver" in window)) {
        reveals.forEach((el) => el.classList.add("is-visible"));
    } else {
        const revealObserver = new IntersectionObserver(
            (entries, obs) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add("is-visible");
                    obs.unobserve(entry.target);
                });
            },
            { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
        );
        reveals.forEach((el, i) => {
            // light stagger for siblings in the same grid
            el.style.transitionDelay = `${(i % 3) * 70}ms`;
            revealObserver.observe(el);
        });
    }

    /* ---------- Touch: reveal colour on the project card nearest screen centre ---------- */
    if (!canHover) {
        const cards = document.querySelectorAll(".project");
        const cardObserver = new IntersectionObserver(
            (entries) => entries.forEach((e) => e.target.classList.toggle("is-active", e.isIntersecting)),
            { rootMargin: "-40% 0px -40% 0px" }
        );
        cards.forEach((c) => cardObserver.observe(c));
    }

    /* ---------- Contact form (Formspree) ---------- */
    const form = document.getElementById("contact-form");
    const status = document.getElementById("form-status");
    const submit = form.querySelector('button[type="submit"]');

    const setStatus = (msg, type) => {
        status.textContent = msg;
        status.classList.remove("is-success", "is-error");
        if (type) status.classList.add(`is-${type}`);
    };

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        // Native validation with accessible feedback
        let firstInvalid = null;
        form.querySelectorAll("input, textarea").forEach((field) => {
            const valid = field.checkValidity();
            field.setAttribute("aria-invalid", String(!valid));
            if (!valid && !firstInvalid) firstInvalid = field;
        });
        if (firstInvalid) {
            setStatus("Please fill in every field with a valid email address.", "error");
            firstInvalid.focus();
            return;
        }

        submit.disabled = true;
        submit.textContent = "Sending…";
        setStatus("");

        try {
            const response = await fetch(form.action, {
                method: "POST",
                body: new FormData(form),
                headers: { Accept: "application/json" },
            });

            if (response.ok) {
                setStatus("Message sent successfully. Thank you!", "success");
                form.reset();
                form.querySelectorAll("[aria-invalid]").forEach((f) => f.removeAttribute("aria-invalid"));
            } else {
                setStatus("Something went wrong. Please try again, or email me directly.", "error");
            }
        } catch {
            setStatus("Network error. Please check your connection, or email me directly.", "error");
        } finally {
            submit.disabled = false;
            submit.textContent = "Send Message";
        }
    });

    form.addEventListener("input", (e) => {
        if (e.target.getAttribute("aria-invalid") === "true" && e.target.checkValidity()) {
            e.target.removeAttribute("aria-invalid");
        }
    });
})();
