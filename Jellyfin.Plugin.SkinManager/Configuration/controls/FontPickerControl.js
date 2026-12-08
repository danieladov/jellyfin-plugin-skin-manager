var FontPickerControl = window.FontPickerControl || class FontPickerControl extends Control {
    constructor(config) {
        super(config);
        this.type = 'fontPicker';
        const legacyPreviewText = "Hello, This is your selected font-family.";
        this.previewText = config.previewText && config.previewText !== legacyPreviewText
            ? config.previewText
            : "The quick brown fox jumps over the lazy dog.";
        this.default = this.normalizeFontValue(this.default);
        this.value = this.normalizeFontValue(this.value);
    }

    generateHTML() {
        const fontValue = this.value ?? "";
        const safeValue = fontValue.replace(/"/g, "&quot;");
        const parsed = this._parseFontSpec(fontValue);
        const previewStyle = parsed.family
            ? ` style="${this._composePreviewStyle(parsed)}"`
            : "";

        return this.renderShell({
            className: "controlCard-font",
            valueHtml: `<span class="valueBadge" id="${this.id}-value">${this.escapeHtml(fontValue || "System default")}</span>`,
            inputHtml: `
                <input
                    is="emby-input"
                    type="text"
                    class="fontPickerInput"
                    label="${this.escapeHtml(this.label || "")}"
                    id="${this.id}"
                    name="${this.id}"
                    value="${safeValue}"
                />
                <div class="fontCont fontPreviewContainer">
                    <p class="fontPreviewText" id="${this.id}-preview"${previewStyle}>${this.escapeHtml(this.previewText)}</p>
                </div>
            `
        });
    }

    attachEventListeners() {
        const input = document.getElementById(this.id);
        const preview = document.getElementById(`${this.id}-preview`);
        const valueBadge = document.getElementById(`${this.id}-value`);

        const updatePreview = (fontValue) => {
            const sanitizedValue = fontValue || "";
            this.value = sanitizedValue;
            const { family, weight, italic } = this._parseFontSpec(sanitizedValue);
            if (preview) {
                preview.style.fontFamily = family || sanitizedValue;
                preview.style.fontWeight = weight ? String(weight) : "";
                preview.style.fontStyle = italic ? "italic" : "";
            }
            if (valueBadge) {
                valueBadge.textContent = sanitizedValue || "System default";
            }
        };

        if (input) {
            const $input = window.jQuery ? window.jQuery(input) : null;
            if ($input && $input.fontpicker) {
                $input.fontpicker({ variants: true });
                $input.on('change', (event) => {
                    updatePreview(event.target.value);
                    if (!event.originalEvent) {
                        input.dispatchEvent(new Event("input", { bubbles: true }));
                    }
                });
            }

            input.addEventListener('input', (event) => updatePreview(event.target.value));
            input.addEventListener('change', (event) => updatePreview(event.target.value));
        }

        updatePreview(this.value);
    }

    _escapeFontFamily(fontFamily) {
        return (fontFamily || "").replace(/"/g, '\\"');
    }

    normalizeFontValue(fontValue) {
        const rawValue = String(fontValue || "").trim();
        if (!rawValue) {
            return "";
        }

        const [familyPart, variantPart] = rawValue.split(":");
        const normalizedFamily = familyPart
            .split(",")[0]
            .trim()
            .replace(/^['"]|['"]$/g, "");

        if (!variantPart) {
            return normalizedFamily;
        }

        return `${normalizedFamily}:${variantPart.trim()}`;
    }

    _parseFontSpec(fontSpec) {
        if (!fontSpec) {
            return { family: "", weight: null, italic: false };
        }

        const [familyPart, variantRaw = ""] = fontSpec.split(":");
        const family = (familyPart || "").trim();
        const variant = (variantRaw || "").trim().toLowerCase();

        let weight = null;
        let italic = false;

        if (!variant) {
            return { family, weight, italic };
        }

        const match = variant.match(/^(\d+)(i)?$/i);
        if (match) {
            weight = parseInt(match[1], 10);
            italic = !!match[2];
            return { family, weight, italic };
        }

        if (variant === "italic") {
            italic = true;
            return { family, weight, italic };
        }

        const numeric = parseInt(variant, 10);
        if (!isNaN(numeric)) {
            weight = numeric;
        }

        return { family, weight, italic };
    }

    generateCSS() {
        if (!this.css) {
            return "";
        }

        const rawValue = String(this.value ?? "").trim();
        if (!rawValue) {
            return "";
        }

        if (this.skipDefaultCss && this.isAtDefaultValue(rawValue)) {
            return "";
        }

        const { family, weight, italic } = this._parseFontSpec(rawValue);
        if (!family) {
            return "";
        }

        const cssSections = [];
        if (this._shouldImportGoogleFont(family)) {
            const encodedFamily = encodeURIComponent(family).replace(/%20/g, "+");
            cssSections.push(`@import url('https://fonts.googleapis.com/css2?family=${encodedFamily}:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap');`);
        }

        const safeFamily = family.replace(/['"\\]/g, "");
        let ruleCss = this.css.split("%value%").join(safeFamily);
        if (weight || italic) {
            const extras = [];
            if (weight) {
                extras.push(`font-weight: ${weight};`);
            }
            if (italic) {
                extras.push("font-style: italic;");
            }
            ruleCss += ` body { ${extras.join(" ")} }`;
        }

        cssSections.push(ruleCss);
        return cssSections.join("\n");
    }

    _shouldImportGoogleFont(family) {
        const normalized = String(family || "").trim().toLowerCase();
        if (!normalized) {
            return false;
        }

        const systemFonts = new Set([
            "arial",
            "arial black",
            "brush script mt",
            "comic sans ms",
            "courier new",
            "garamond",
            "georgia",
            "helvetica",
            "impact",
            "lucida console",
            "lucida sans unicode",
            "palatino linotype",
            "sans-serif",
            "segoe ui",
            "serif",
            "system-ui",
            "tahoma",
            "times new roman",
            "trebuchet ms",
            "verdana",
            "monospace"
        ]);

        return !systemFonts.has(normalized);
    }

    _composePreviewStyle({ family, weight, italic }) {
        const parts = [];
        if (family) {
            parts.push(`font-family: ${this._escapeFontFamily(family)};`);
        }
        if (weight) {
            parts.push(`font-weight: ${weight};`);
        }
        if (italic) {
            parts.push("font-style: italic;");
        }
        return parts.join(" ");
    }
}

window.FontPickerControl = FontPickerControl;
