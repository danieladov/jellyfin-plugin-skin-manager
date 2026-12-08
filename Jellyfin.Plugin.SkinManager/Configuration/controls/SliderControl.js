var SliderControl = window.SliderControl || class SliderControl extends Control {
    constructor(config) {
        super(config);
        this.min = config.min;
        this.max = config.max;
        this.step = config.step;
        this.type = 'slider';
    }

    generateHTML() {
        const minAttr = this.min !== undefined && this.min !== null && this.min !== "" ? ` min="${this.escapeHtml(this.min)}"` : "";
        const maxAttr = this.max !== undefined && this.max !== null && this.max !== "" ? ` max="${this.escapeHtml(this.max)}"` : "";
        const stepAttr = this.step !== undefined && this.step !== null && this.step !== "" ? ` step="${this.escapeHtml(this.step)}"` : "";

        return this.renderShell({
            className: "controlCard-slider",
            inputHtml: `
                <div class="sliderField">
                    <label class="inputLabel inputLabelUnfocused" for="${this.id}">${this.escapeHtml(this.label || "Value")}</label>
                    <input type="range" class="slider" value="${this.escapeHtml(this.value)}" data-css="${this.escapeHtml(this.css)}" id="${this.id}"${minAttr}${maxAttr}${stepAttr}>
                    <div class="sliderMeta">
                        <span>${this.escapeHtml(this.min ?? "")}${this.escapeHtml(this.unit)}</span>
                        <span id="${this.id}-value">${this.escapeHtml(this.formatValueLabel())}</span>
                        <span>${this.escapeHtml(this.max ?? "")}${this.escapeHtml(this.unit)}</span>
                    </div>
                </div>
            `
        });
    }

    attachEventListeners() {
        const slider = document.getElementById(this.id);
        if (!slider) {
            return;
        }

        const valueBadge = document.getElementById(`${this.id}-value`);
        slider.addEventListener('input', (event) => {
            this.value = event.target.value;
            if (valueBadge) {
                valueBadge.textContent = this.formatValueLabel();
            }
        });
    }
}

window.SliderControl = SliderControl;
