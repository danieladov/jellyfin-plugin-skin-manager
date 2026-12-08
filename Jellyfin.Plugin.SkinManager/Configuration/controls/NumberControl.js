var NumberControl = window.NumberControl || class NumberControl extends Control {
    constructor(config) {
        super(config);
        this.min = config.min;
        this.max = config.max;
        this.step = config.step;
        this.type = 'number';
    }

    generateHTML() {
        const minAttr = this.min !== undefined && this.min !== null && this.min !== "" ? ` min="${this.escapeHtml(this.min)}"` : "";
        const maxAttr = this.max !== undefined && this.max !== null && this.max !== "" ? ` max="${this.escapeHtml(this.max)}"` : "";
        const stepAttr = this.step !== undefined && this.step !== null && this.step !== "" ? ` step="${this.escapeHtml(this.step)}"` : "";

        return this.renderShell({
            className: "controlCard-number",
            valueHtml: `<span class="valueBadge" id="${this.id}-value">${this.escapeHtml(this.formatValueLabel())}</span>`,
            inputHtml: `
                <input is="emby-input" type="number" class="number" label="${this.escapeHtml(this.label || "")}"
                    value="${this.escapeHtml(this.value)}" id="${this.id}"${minAttr}${maxAttr}${stepAttr}>
            `
        });
    }

    attachEventListeners() {
        const numberInput = document.getElementById(this.id);
        if (!numberInput) {
            return;
        }

        const valueBadge = document.getElementById(`${this.id}-value`);
        numberInput.addEventListener('input', (event) => {
            this.value = event.target.value;
            if (valueBadge) {
                valueBadge.textContent = this.formatValueLabel();
            }
        });
    }
}

window.NumberControl = NumberControl;
