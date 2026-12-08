var Control = window.Control || class Control {
    constructor({ label, description, value, default: defaultValue, css, skipDefaultCss, unit }) {
        this.id = this.constructor.name + Math.random().toString(36).substring(7);
        this.label = label;
        this.default = defaultValue;
        this.value = value ?? defaultValue;
        this.css = css || "";
        this.description = description || '';
        this.skipDefaultCss = Boolean(skipDefaultCss);
        this.unit = typeof unit === "string" ? unit : "";
    }

    generateHTML() {
        return "";
    }

    isAtDefaultValue(value = this.value) {
        const current = value ?? "";
        const fallback = this.default ?? "";
        return String(current) === String(fallback);
    }

    generateCSS() {
        if (!this.css) {
            return "";
        }

        const rawValue = this.value ?? "";
        if (this.css.includes("%value%") && String(rawValue).trim() === "") {
            return "";
        }

        if (this.skipDefaultCss && this.isAtDefaultValue(rawValue)) {
            return "";
        }

        return this.css.split("%value%").join(rawValue);
    }

    escapeHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    getDescription() {
        return typeof this.description === "string" ? this.description.trim() : "";
    }

    formatValueLabel(value = this.value) {
        const formatted = String(value ?? "").trim();
        if (!formatted) {
            return "Default";
        }

        const displayValue = this.unit ? `${formatted}${this.unit}` : formatted;
        if (this.skipDefaultCss && this.isAtDefaultValue(value)) {
            return `${displayValue} (Default)`;
        }

        return displayValue;
    }

    renderShell({ inputHtml, description = this.getDescription(), className = "" }) {
        const helperHtml = description
            ? `<p class="controlDescription">${this.escapeHtml(description)}</p>`
            : "";
        const sectionClass = className ? ` class="${this.escapeHtml(className)}"` : "";

        return `
            <section${sectionClass}>
                ${inputHtml}
                ${helperHtml}
            </section>
        `;
    }
}

window.Control = Control;
