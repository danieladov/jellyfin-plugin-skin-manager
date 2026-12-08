var ColorControl = window.ColorControl || class ColorControl extends Control {
    constructor(config) {
        super(config);
        this.type = 'color';
    }

    generateHTML() {
        const safeValue = this.escapeHtml(this.value || "");
        const swatchValue = safeValue || "transparent";

        return this.renderShell({
            className: "controlCard-color",
            valueHtml: `
                <span class="valueBadge valueBadge-color" id="${this.id}-value">
                    <span class="colorSwatch" style="--swatch-color:${swatchValue};"></span>
                    <span>${safeValue || "Default"}</span>
                </span>
            `,
            inputHtml: `
                <label class="inputLabel inputLabelUnfocused" for="${this.id}">${this.escapeHtml(this.label || "Color")}</label>
                <input
                    class="color"
                    type="text"
                    id="${this.id}"
                    name="${this.id}"
                    value="${safeValue}"
                    data-css="${this.escapeHtml(this.css)}"
                />
            `
        });
    }

    attachEventListeners() {
        this.initColorpicker();
    }

    initColorpicker() {
        const input = document.getElementById(this.id);
        if (!input || typeof window.jQuery === "undefined") {
            return;
        }

        const $el = window.jQuery(input);
        if (!$el.length || typeof $el.spectrum !== "function") {
            return;
        }

        const notifyChange = () => {
            input.value = this.value;
            input.dispatchEvent(new Event("input", { bubbles: true }));
        };

        $el.spectrum({
            color: this.value,
            allowEmpty: true,
            showInput: true,
            className: "full-spectrum",
            showInitial: true,
            showPalette: true,
            showAlpha: true,
            showSelectionPalette: true,
            maxSelectionSize: 10,
            preferredFormat: "hex",
            localStorageKey: "spectrum.demo",
            move: (color) => {
                this.value = this._formatColor(color);
                this.updateValueBadge();
                notifyChange();
            },
            show: function () {

            },
            beforeShow: function () {

            },
            hide: function () {

            },
            change: (color) => {
                this.value = this._formatColor(color);
                this.updateValueBadge();
                notifyChange();
            },
            palette: [
                ["rgb(0, 0, 0)", "rgb(67, 67, 67)", "rgb(102, 102, 102)",
                    "rgb(204, 204, 204)", "rgb(217, 217, 217)", "rgb(255, 255, 255)"
                ],
                ["rgb(152, 0, 0)", "rgb(255, 0, 0)", "rgb(255, 153, 0)", "rgb(255, 255, 0)", "rgb(0, 255, 0)",
                    "rgb(0, 255, 255)", "rgb(74, 134, 232)", "rgb(0, 0, 255)", "rgb(153, 0, 255)", "rgb(255, 0, 255)"
                ],
                ["rgb(230, 184, 175)", "rgb(244, 204, 204)", "rgb(252, 229, 205)", "rgb(255, 242, 204)", "rgb(217, 234, 211)",
                    "rgb(208, 224, 227)", "rgb(201, 218, 248)", "rgb(207, 226, 243)", "rgb(217, 210, 233)", "rgb(234, 209, 220)",
                    "rgb(221, 126, 107)", "rgb(234, 153, 153)", "rgb(249, 203, 156)", "rgb(255, 229, 153)", "rgb(182, 215, 168)",
                    "rgb(162, 196, 201)", "rgb(164, 194, 244)", "rgb(159, 197, 232)", "rgb(180, 167, 214)", "rgb(213, 166, 189)",
                    "rgb(204, 65, 37)", "rgb(224, 102, 102)", "rgb(246, 178, 107)", "rgb(255, 217, 102)", "rgb(147, 196, 125)",
                    "rgb(118, 165, 175)", "rgb(109, 158, 235)", "rgb(111, 168, 220)", "rgb(142, 124, 195)", "rgb(194, 123, 160)",
                    "rgb(166, 28, 0)", "rgb(204, 0, 0)", "rgb(230, 145, 56)", "rgb(241, 194, 50)", "rgb(106, 168, 79)",
                    "rgb(69, 129, 142)", "rgb(60, 120, 216)", "rgb(61, 133, 198)", "rgb(103, 78, 167)", "rgb(166, 77, 121)",
                    "rgb(91, 15, 0)", "rgb(102, 0, 0)", "rgb(120, 63, 4)", "rgb(127, 96, 0)", "rgb(39, 78, 19)",
                    "rgb(12, 52, 61)", "rgb(28, 69, 135)", "rgb(7, 55, 99)", "rgb(32, 18, 77)", "rgb(76, 17, 48)"
                ]
            ]
        });
    }

    _formatColor(color) {
        if (!color) {
            return "";
        }

        return color.getAlpha() < 1 ? color.toHex8String() : color.toHexString();
    }

    updateValueBadge() {
        const valueBadge = document.getElementById(`${this.id}-value`);
        if (!valueBadge) {
            return;
        }

        const label = valueBadge.querySelector("span:last-child");
        const swatch = valueBadge.querySelector(".colorSwatch");
        const formatted = this.value || "Default";

        if (label) {
            label.textContent = formatted;
        }

        if (swatch) {
            swatch.style.setProperty("--swatch-color", this.value || "transparent");
        }
    }
}

window.ColorControl = ColorControl;
