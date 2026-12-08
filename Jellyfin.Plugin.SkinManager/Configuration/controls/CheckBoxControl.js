var CheckBoxControl = window.CheckBoxControl || class CheckBoxControl extends Control {
    constructor(config) {
        super(config);
        this.type = 'checkbox';
    }

    generateHTML() {
        const isChecked = !!this.value;
        const checkValue = isChecked ? "checked" : "";
        const stateText = isChecked ? "Enabled" : "Disabled";
        const stateClass = isChecked ? "is-on" : "is-off";

        return this.renderShell({
            className: "controlCard-checkbox",
            valueHtml: `<span class="statusPill ${stateClass}" id="${this.id}-pill">${stateText}</span>`,
            inputHtml: `
                <label for="${this.id}">
                    <input class="checkbox" type="checkbox" is="emby-checkbox" id="${this.id}" ${checkValue} />
                    <span class="checkboxState" id="${this.id}-state">${this.escapeHtml(this.label || "Option")}</span>
                </label>
            `
        });
    }

    generateCSS() {
        if (!this.css) {
            return "";
        }

        if (this.css.includes("%value%")) {
            return this.css.split("%value%").join(Boolean(this.value));
        }

        return this.value ? this.css : "";
    }

    attachEventListeners() {
        const checkbox = document.getElementById(this.id);
        if (!checkbox) {
            return;
        }

        const pill = document.getElementById(`${this.id}-pill`);
        checkbox.addEventListener('change', (event) => {
            this.value = event.target.checked;
            const enabled = !!this.value;
            if (pill) {
                pill.textContent = enabled ? "Enabled" : "Disabled";
                pill.classList.toggle("is-on", enabled);
                pill.classList.toggle("is-off", !enabled);
            }
        });
    }

}

window.CheckBoxControl = CheckBoxControl;
