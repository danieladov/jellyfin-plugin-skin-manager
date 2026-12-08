var MainController = class MainController {
    constructor(jsonUrl) {
        this.jsonUrl = jsonUrl;
        this.skins = [];
        this.currentSkin = null;
        this.appliedSkin = null;
        this.shellElement = document.getElementById("skinManagerShell");
        this.workspaceTabPresetsElement = document.getElementById("workspaceTabPresets");
        this.workspaceTabCustomizeElement = document.getElementById("workspaceTabCustomize");
        this.workspaceCustomizeCountElement = document.getElementById("workspaceCustomizeCount");
        this.selectedSkinThumbElement = document.getElementById("selectedSkinThumb");
        this.selectedSkinNameElement = document.getElementById("selectedSkinName");
        this.selectedSkinBadgesElement = document.getElementById("selectedSkinBadges");
        this.selectedSkinMetaElement = document.getElementById("selectedSkinMeta");
        this.workspaceModeButton = document.getElementById("workspaceModeButton");
        this.workspaceModeButtonLabel = document.getElementById("workspaceModeButtonLabel");
        this.presetBrowserPanelElement = document.getElementById("presetBrowserPanel");
        this.customizePanelBannerElement = document.getElementById("customizePanelBanner");
        this.customizePanelHintElement = document.getElementById("customizePanelHint");
        this.activeWorkspaceTab = "presets";
        this.selectElement = document.getElementById("cssOptions");
        this.descriptionElement = document.getElementById("description");
        this.optionsElement = document.getElementById("options");
        this.setSkinButton = document.getElementById("setSkin");
        this.setSkinButtonLabel = this.setSkinButton ? this.setSkinButton.querySelector("span") : null;
        this.presetBrowserElement = document.getElementById("presetBrowser");
        this.presetBrowserListElement = document.getElementById("presetBrowserList");
        this.presetSearchElement = document.getElementById("presetSearch");
        this.presetSourceFilterElement = document.getElementById("presetSourceFilter");
        this.presetCompatibilityFilterElement = document.getElementById("presetCompatibilityFilter");
        this.compatibilityCalloutElement = document.getElementById("skinCompatibilityCallout");
        this.presetBrowserStatusElement = document.getElementById("presetBrowserStatus");
        this.serverVersion = this.detectServerVersionSync();
        this.shareToolsElement = document.getElementById("skinShareTools");
        this.shareParkingElement = document.getElementById("skinShareParking");
        this.exportNameElement = document.getElementById("skinExportName");
        this.exportDescriptionElement = document.getElementById("skinExportDescription");
        this.exportDownloadButton = document.getElementById("skinExportDownload");
        this.exportCopyButton = document.getElementById("skinExportCopy");
        this.exportStatusElement = document.getElementById("skinExportStatus");
        this.configController = new ConfigController();
        this.bundledSkins = [];
        this.importedSkins = [];
        this.sourceSkins = [];
        this.skinSources = [];
        this.officialManifest = null;
        this.officialManifestStatus = null;
        this.officialManifestSignature = "";
        this.importedSkinsSignature = "";
        this.skinSourcesSignature = "";
        this.isInitialized = false;
        this.libraryRefreshPromise = null;
        this.libraryChangedHandler = null;
        this.viewShowHandler = null;
        this.currentSetupSkin = null;
        this.previewState = { index: 0, count: 0 };
        this.livePreviewTimer = null;
        this.previewExpanded = false;
        this.previewKeydownHandler = null;
        this.livePreviewObserver = null;
        this.livePreviewCurrentUrl = null;
    }

    async init() {
        try {
            const [officialManifest, appliedSkin, importedSkins, skinSources, serverVersion] = await Promise.all([
                this.configController.loadOfficialSkinManifest(this.jsonUrl),
                this.loadCurrentSkinFromHistory(),
                this.configController.loadImportedSkins(),
                this.configController.loadSkinSources(),
                this.loadServerVersion()
            ]);

            if (serverVersion) {
                this.serverVersion = serverVersion;
            }

            this.appliedSkin = appliedSkin;
            this.importedSkins = importedSkins;
            this.skinSources = skinSources;
            this.importedSkinsSignature = this.createImportedSkinsSignature(importedSkins);
            this.skinSourcesSignature = this.createSkinSourcesSignature(skinSources);
            this.officialManifest = officialManifest;
            const savedOfficialStatus = await this.configController.loadOfficialManifestStatus();
            this.officialManifestSignature = this.createOfficialManifestSignature(savedOfficialStatus);
            this.officialManifestStatus = this.createOfficialManifestStatus(officialManifest)
                || this.createOfficialManifestStatus(savedOfficialStatus);
            this.loadSkins(officialManifest);
            this.addImportedSkins(importedSkins);
            this.injectCurrentSkin(appliedSkin);
            this.rebuildSkinList();
            this.populateSelect();
            this.setWorkspaceTab(this.activeWorkspaceTab);
            this.showOfficialManifestStatus();
            this.initEventListeners();
            this.isInitialized = true;
            this.loadSourceSkins().catch(error => {
                console.warn("Could not load manifest skins:", error);
                this.setPresetBrowserStatus("Some manifest sources could not be loaded.", "error");
            });
        } catch (error) {
            console.error("Error loading skins:", error);
        }
    }

    createSkin(skinData, meta = {}) {
        return this.setSkinMeta(new Skin(skinData), meta);
    }

    setSkinMeta(skin, meta = {}) {
        if (!skin) {
            return skin;
        }

        Object.entries(meta).forEach(([key, value]) => {
            Object.defineProperty(skin, key, {
                value,
                writable: true,
                configurable: true,
                enumerable: false
            });
        });

        return skin;
    }

    rebuildSkinList() {
        this.skins = [
            ...(this.currentSetupSkin ? [this.currentSetupSkin] : []),
            ...this.bundledSkins,
            ...this.importedSkins,
            ...this.sourceSkins
        ];
    }

    async loadSourceSkins() {
        const enabledSources = this.skinSources.filter(source => source && source.enabled !== false);
        if (!enabledSources.length) {
            return;
        }

        this.setPresetBrowserStatus("Loading manifest sources...");

        const sourceSkins = [];
        const failedSources = [];

        for (const source of enabledSources) {
            try {
                const manifest = await this.configController.fetchSkinSource(source);
                manifest.skins.forEach(skinData => {
                    try {
                        const skin = this.createSkin(skinData, {
                            isExternal: true,
                            sourceType: "source",
                            sourceId: source.id,
                            sourceName: manifest.sourceName || source.name,
                            sourceUrl: source.url
                        });
                        sourceSkins.push(skin);
                    } catch (error) {
                        console.warn("Ignoring invalid manifest skin:", skinData, error);
                    }
                });
            } catch (error) {
                console.warn(`Could not load source ${source.name}:`, error);
                failedSources.push(source.name);
            }
        }

        this.sourceSkins = sourceSkins;
        this.rebuildSkinList();
        this.populateSelect(this.currentSkin);

        if (failedSources.length) {
            const officialStatus = this.getOfficialManifestStatus();
            const sourceStatus = `Could not load: ${failedSources.join(", ")}.`;
            this.setPresetBrowserStatus(
                officialStatus ? `${officialStatus.message} ${sourceStatus}` : sourceStatus,
                "error"
            );
            return;
        }

        this.showOfficialManifestStatus();
    }

    async loadCurrentSkinFromHistory() {
        try {
            const [history, config] = await Promise.all([
                this.configController.loadHistorySkins(),
                this.configController.getPluginConfiguration()
            ]);

            if (!Array.isArray(history) || history.length === 0) {
                return null;
            }

            const selectedSkinName = typeof config?.selectedSkin === "string"
                ? config.selectedSkin.trim()
                : "";

            const selectedSkin = selectedSkinName
                ? history.find(skin => skin && skin.name === selectedSkinName)
                : null;

            return selectedSkin || history[0];
        } catch (error) {
            console.warn("Could not load the currently applied skin:", error);
            return null;
        }
    }

    loadSkins(manifest) {
        const skins = Array.isArray(manifest?.skins) ? manifest.skins : [];
        this.bundledSkins = skins
            .filter(skin => skin && typeof skin === "object")
            .map(skin => {
                try {
                    return this.createSkin(skin, {
                        sourceType: "official",
                        sourceId: ConfigController.OFFICIAL_SOURCE_ID,
                        sourceName: ConfigController.OFFICIAL_SOURCE_NAME,
                        sourceUrl: ConfigController.OFFICIAL_MANIFEST_URL,
                        sourceLoadMode: manifest?.loadMode || "remote"
                    });
                } catch (error) {
                    console.warn("Ignoring invalid skin definition:", skin, error);
                    return null;
                }
            })
            .filter(Boolean);
    }

    addImportedSkins(importedSkins) {
        if (!Array.isArray(importedSkins) || importedSkins.length === 0) {
            this.importedSkins = [];
            return;
        }

        const importedNames = new Set();
        const uniqueImportedSkins = importedSkins.filter(skin => {
            if (!skin || typeof skin.name !== "string") {
                return false;
            }

            const normalizedName = skin.name.trim().toLocaleLowerCase();
            if (!normalizedName || importedNames.has(normalizedName)) {
                return false;
            }

            importedNames.add(normalizedName);
            return true;
        });

        this.importedSkins = uniqueImportedSkins.map(skin => this.setSkinMeta(skin, {
            sourceType: "imported",
            sourceId: "imported",
            sourceName: "Imported skins"
        }));
    }

    createImportedSkinsSignature(importedSkins) {
        return JSON.stringify((Array.isArray(importedSkins) ? importedSkins : [])
            .map(skin => this.configController.toPlainSkin(skin)));
    }

    createSkinSourcesSignature(skinSources) {
        return JSON.stringify((Array.isArray(skinSources) ? skinSources : [])
            .map(source => ({
                id: source?.id || "",
                name: source?.name || "",
                url: source?.url || "",
                enabled: source?.enabled !== false,
                status: source?.status || "",
                lastCheckedAt: source?.lastCheckedAt || "",
                skinCount: Number.isFinite(Number(source?.skinCount)) ? Number(source.skinCount) : 0,
                manifestName: source?.manifestName || "",
                manifestDescription: source?.manifestDescription || ""
            })));
    }

    createOfficialManifestSignature(status) {
        return JSON.stringify({
            status: status?.status || "",
            loadMode: status?.loadMode || "",
            lastCheckedAt: status?.lastCheckedAt || "",
            cachedAt: status?.cachedAt || "",
            skinCount: Number.isFinite(Number(status?.skinCount)) ? Number(status.skinCount) : 0,
            message: status?.message || ""
        });
    }

    async applyOfficialManifestUpdate(manifest) {
        if (!manifest) {
            return;
        }

        const previousSelection = this.currentSkin;
        const savedOfficialStatus = await this.configController.loadOfficialManifestStatus();
        this.officialManifest = manifest;
        this.officialManifestSignature = this.createOfficialManifestSignature(savedOfficialStatus);
        this.officialManifestStatus = this.createOfficialManifestStatus(manifest)
            || this.createOfficialManifestStatus(savedOfficialStatus);
        this.loadSkins(manifest);
        this.rebuildSkinList();
        this.populateSelect(previousSelection);
        this.showOfficialManifestStatus();
    }

    refreshLibraryState() {
        if (!this.isInitialized) {
            return Promise.resolve();
        }

        if (this.libraryRefreshPromise) {
            return this.libraryRefreshPromise;
        }

        this.libraryRefreshPromise = this.refreshLibraryStateInternal()
            .finally(() => {
                this.libraryRefreshPromise = null;
            });

        return this.libraryRefreshPromise;
    }

    async refreshLibraryStateInternal() {
        try {
            const [importedSkins, skinSources, officialStatus] = await Promise.all([
                this.configController.loadImportedSkins(),
                this.configController.loadSkinSources(),
                this.configController.loadOfficialManifestStatus()
            ]);

            const importedSignature = this.createImportedSkinsSignature(importedSkins);
            const sourcesSignature = this.createSkinSourcesSignature(skinSources);
            const officialSignature = this.createOfficialManifestSignature(officialStatus);
            const importedChanged = importedSignature !== this.importedSkinsSignature;
            const sourcesChanged = sourcesSignature !== this.skinSourcesSignature;
            const officialChanged = officialSignature !== this.officialManifestSignature;

            if (!importedChanged && !sourcesChanged && !officialChanged) {
                return;
            }

            const previousSelection = this.currentSkin;

            if (officialChanged) {
                const updatedManifest = await this.configController.loadOfficialSkinManifest(this.jsonUrl);
                const latestOfficialStatus = await this.configController.loadOfficialManifestStatus();
                this.officialManifest = updatedManifest;
                this.officialManifestSignature = this.createOfficialManifestSignature(latestOfficialStatus);
                this.officialManifestStatus = this.createOfficialManifestStatus(updatedManifest)
                    || this.createOfficialManifestStatus(latestOfficialStatus);
                this.loadSkins(updatedManifest);
            }

            if (importedChanged) {
                this.addImportedSkins(importedSkins);
                this.importedSkinsSignature = importedSignature;
            }

            if (sourcesChanged) {
                this.skinSources = skinSources;
                this.skinSourcesSignature = sourcesSignature;
                this.sourceSkins = [];
            }

            this.rebuildSkinList();
            this.populateSelect(previousSelection);
            this.showOfficialManifestStatus();

            if (sourcesChanged) {
                await this.loadSourceSkins();
            }
        } catch (error) {
            console.warn("Could not refresh library skins:", error);
        }
    }

    injectCurrentSkin(currentSkin) {
        if (!currentSkin) {
            return;
        }

        this.currentSetupSkin = this.cloneAsCurrentSkin(currentSkin);
    }

    cloneAsCurrentSkin(skin) {
        if (!skin) {
            return null;
        }

        const plainSkin = JSON.parse(JSON.stringify(skin));
        const baseName = this.extractSkinBaseName(plainSkin.name);
        plainSkin.name = baseName;
        plainSkin.description = plainSkin.description || "This is the setup currently applied on your server, including saved overrides.";

        if (Array.isArray(plainSkin.categories)) {
            let hasCustomCss = false;
            plainSkin.categories = plainSkin.categories.filter(cat => {
                if (!cat) {
                    return false;
                }

                if (cat.name !== "Custom CSS") {
                    return true;
                }

                if (hasCustomCss) {
                    return false;
                }

                hasCustomCss = true;
                return true;
            });
        }

        const currentSetupSkin = new Skin(plainSkin);
        currentSetupSkin.isCurrentSetup = true;
        return this.setSkinMeta(currentSetupSkin, {
            sourceType: "current",
            sourceId: "current",
            sourceName: "Current setup"
        });
    }

    extractSkinBaseName(name) {
        return this.configController.getSkinBaseName(name, "unknown");
    }

    escapeHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    isCurrentSkinSelected() {
        return !!this.currentSkin?.isCurrentSetup
            || typeof this.currentSkin?.name === "string"
            && this.currentSkin.name.startsWith("Currently applied - ");
    }

    setApplyButtonState({ busy = false, disabled = false } = {}) {
        if (!this.setSkinButton) {
            return;
        }

        const isDisabled = busy || disabled || !this.currentSkin;
        this.setSkinButton.disabled = isDisabled;

        if (!this.setSkinButtonLabel) {
            return;
        }

        if (busy) {
            this.setSkinButtonLabel.textContent = "Applying...";
            return;
        }

        if (this.isCurrentSkinSelected()) {
            this.setSkinButtonLabel.textContent = "Reapply Current Setup";
            return;
        }

        this.setSkinButtonLabel.textContent = "Apply Skin";
    }

    populateSelect(selectedSkin = null) {
        this.selectElement.innerHTML = "";

        this.skins.forEach((skin, index) => {
            const option = document.createElement("option");
            option.value = index;
            option.textContent = this.getSkinSelectLabel(skin);
            this.selectElement.appendChild(option);
        });

        if (this.skins.length <= 0) {
            this.currentSkin = null;
            this.descriptionElement.textContent = "No skins available.";
            this.optionsElement.innerHTML = "";
            this.renderPresetSourceFilter();
            this.renderPresetCompatibilityFilter();
            this.renderPresetBrowser();
            this.renderSkinCompatibilityCallout();
            this.renderSelectedSkinSummary();
            this.setApplyButtonState({ disabled: true });
            return;
        }

        const selectedIndex = selectedSkin
            ? Math.max(0, this.skins.findIndex(skin => this.isSameSkinOption(skin, selectedSkin)))
            : 0;

        this.selectElement.value = selectedIndex;
        this.currentSkin = this.skins[selectedIndex];
        this.showSkin();
    }

    isSameSkinOption(left, right) {
        if (!left || !right) {
            return false;
        }

        return left === right
            || left.name === right.name
            && this.getSkinSourceKey(left) === this.getSkinSourceKey(right);
    }

    getSkinSelectLabel(skin) {
        if (skin?.isCurrentSetup) {
            return `Currently applied - ${this.extractSkinBaseName(skin.name)}`;
        }

        return skin?.isImported ? `${skin.name} (imported)` : skin?.name || "Unnamed skin";
    }

    renderPresetSourceFilter() {
        if (!this.presetSourceFilterElement) {
            return;
        }

        const selectedValue = this.presetSourceFilterElement.value || "all";
        const options = [
            { value: "all", label: "All sources" },
            ...(this.currentSetupSkin ? [{ value: "current", label: "Current setup" }] : []),
            { value: "official", label: "Official" },
            ...(this.importedSkins.length ? [{ value: "imported", label: "Imported skins" }] : []),
            ...this.skinSources
                .filter(source => source && source.enabled !== false)
                .map(source => ({
                    value: `source:${source.id}`,
                    label: source.name
                }))
        ];

        this.presetSourceFilterElement.innerHTML = "";
        options.forEach(optionData => {
            const option = document.createElement("option");
            option.value = optionData.value;
            option.textContent = optionData.label;
            this.presetSourceFilterElement.appendChild(option);
        });

        this.presetSourceFilterElement.value = options.some(option => option.value === selectedValue)
            ? selectedValue
            : "all";
    }

    detectServerVersionSync() {
        try {
            if (typeof ApiClient === "undefined" || !ApiClient) {
                return "";
            }

            if (typeof ApiClient.serverVersion === "function") {
                return this.cleanText(ApiClient.serverVersion());
            }

            return this.cleanText(ApiClient._serverVersion);
        } catch (error) {
            return "";
        }
    }

    async loadServerVersion() {
        if (this.serverVersion) {
            return this.serverVersion;
        }

        try {
            if (typeof ApiClient !== "undefined" && ApiClient && typeof ApiClient.getPublicSystemInfo === "function") {
                const info = await ApiClient.getPublicSystemInfo();
                return this.cleanText(info?.Version);
            }
        } catch (error) {
            console.warn("Could not detect Jellyfin server version:", error);
        }

        return "";
    }

    parseVersionParts(version) {
        const cleaned = this.cleanText(version);
        if (!cleaned) {
            return [];
        }

        const match = cleaned.match(/\d+(?:\.\d+)*/);
        if (!match) {
            return [];
        }

        return match[0].split(".").map(part => parseInt(part, 10)).filter(num => !Number.isNaN(num));
    }

    isVersionAtMost(version, maxVersion) {
        const current = this.parseVersionParts(version);
        const bound = this.parseVersionParts(maxVersion);
        if (!current.length || !bound.length) {
            return null;
        }

        for (let i = 0; i < bound.length; i += 1) {
            const left = current[i] ?? 0;
            const right = bound[i];
            if (left < right) {
                return true;
            }
            if (left > right) {
                return false;
            }
        }

        return true;
    }

    isVersionAtLeast(version, minVersion) {
        const current = this.parseVersionParts(version);
        const bound = this.parseVersionParts(minVersion);
        if (!current.length || !bound.length) {
            return null;
        }

        for (let i = 0; i < bound.length; i += 1) {
            const left = current[i] ?? 0;
            const right = bound[i];
            if (left > right) {
                return true;
            }
            if (left < right) {
                return false;
            }
        }

        return true;
    }

    formatShortServerVersion(version = this.serverVersion) {
        const parts = this.parseVersionParts(version);
        if (!parts.length) {
            return "";
        }

        return parts[0] >= 12 ? String(parts[0]) : parts.slice(0, 2).join(".");
    }

    isModernDefaultServer(version = this.serverVersion) {
        const parts = this.parseVersionParts(version);
        return parts.length > 0 && parts[0] >= 12;
    }

    getSkinCompatibilityInfo(skin) {
        const compatibility = skin?.compatibility && typeof skin.compatibility === "object"
            ? skin.compatibility
            : null;
        const layouts = Array.isArray(compatibility?.layouts) ? compatibility.layouts : [];
        const minVersion = this.cleanText(compatibility?.minVersion);
        const testedUpTo = this.cleanText(compatibility?.testedUpTo);
        const note = this.cleanText(compatibility?.note);
        const status = this.cleanText(compatibility?.status).toLowerCase() || (compatibility ? "verified" : "unknown");
        const hasMetadata = Boolean(compatibility && (layouts.length || minVersion || testedUpTo || note));
        const supportsModern = layouts.includes("modern");
        const supportsLegacy = layouts.includes("legacy");
        const supportsTv = layouts.includes("tv");
        const isLegacyOnly = !supportsModern && (supportsLegacy || supportsTv);
        const isWip = status === "wip";

        let testedForServer = null;
        if (this.serverVersion && testedUpTo) {
            const withinMax = this.isVersionAtMost(this.serverVersion, testedUpTo);
            const withinMin = minVersion ? this.isVersionAtLeast(this.serverVersion, minVersion) : true;
            if (withinMax !== null && withinMin !== null) {
                testedForServer = withinMax && withinMin;
            }
        }

        let layoutLabel = "";
        let tone = "unknown";
        if (supportsModern) {
            layoutLabel = isWip ? "Modern UI (WIP)" : "Modern UI";
            tone = isWip ? "wip" : "modern";
        } else if (isLegacyOnly) {
            layoutLabel = isWip ? "Legacy UI (WIP)" : "Legacy UI";
            tone = isWip ? "wip" : "legacy";
        }

        return {
            hasMetadata,
            minVersion,
            testedUpTo,
            layouts,
            status,
            note,
            supportsModern,
            supportsLegacy,
            supportsTv,
            isLegacyOnly,
            isWip,
            testedForServer,
            layoutLabel,
            tone,
            versionLabel: testedUpTo ? `JF ${testedUpTo}` : ""
        };
    }

    renderPresetCompatibilityFilter() {
        if (!this.presetCompatibilityFilterElement) {
            return;
        }

        const selectedValue = this.presetCompatibilityFilterElement.value || "all";
        const shortServerVersion = this.formatShortServerVersion();
        const modernLabel = this.isModernDefaultServer()
            ? "Modern UI (Recommended)"
            : "Modern UI";
        const hasUnknownSkins = this.skins.some(skin => !this.getSkinCompatibilityInfo(skin).hasMetadata);

        const options = [
            { value: "all", label: "All skins" },
            { value: "modern", label: modernLabel },
            { value: "modern-verified", label: "Modern UI (Verified)" },
            { value: "legacy", label: "Legacy UI only" },
            ...(shortServerVersion ? [{ value: "server-tested", label: `Tested on JF ${shortServerVersion}` }] : []),
            ...(hasUnknownSkins ? [{ value: "unknown", label: "Not specified" }] : [])
        ];

        this.presetCompatibilityFilterElement.innerHTML = "";
        options.forEach(optionData => {
            const option = document.createElement("option");
            option.value = optionData.value;
            option.textContent = optionData.label;
            this.presetCompatibilityFilterElement.appendChild(option);
        });

        this.presetCompatibilityFilterElement.value = options.some(option => option.value === selectedValue)
            ? selectedValue
            : "all";
    }

    matchesCompatibilityFilter(skin, filterValue) {
        if (!filterValue || filterValue === "all") {
            return true;
        }

        const info = this.getSkinCompatibilityInfo(skin);
        switch (filterValue) {
            case "modern":
                return info.supportsModern;
            case "modern-verified":
                return info.supportsModern && !info.isWip;
            case "legacy":
                return info.isLegacyOnly;
            case "server-tested":
                return info.testedForServer === true;
            case "unknown":
                return !info.hasMetadata;
            default:
                return true;
        }
    }

    renderPresetBrowser({ preserveScroll = true } = {}) {
        if (!this.presetBrowserListElement) {
            return;
        }

        const previousScrollTop = preserveScroll ? this.presetBrowserListElement.scrollTop : 0;

        this.renderPresetSourceFilter();
        this.renderPresetCompatibilityFilter();
        this.clearElement(this.presetBrowserListElement);

        const visibleSkins = this.getFilteredPresetSkins();
        if (!visibleSkins.length) {
            this.presetBrowserListElement.appendChild(this.createPresetEmptyState());
            this.presetBrowserListElement.scrollTop = 0;
            return;
        }

        this.getPresetGroups().forEach(group => {
            const groupSkins = visibleSkins.filter(entry => this.getSkinSourceKey(entry.skin) === group.key);
            if (!groupSkins.length) {
                return;
            }

            const section = document.createElement("section");
            section.className = "presetBrowserGroup";

            const header = document.createElement("div");
            header.className = "presetBrowserGroupHeader";
            header.textContent = `${group.label} (${groupSkins.length})`;
            section.appendChild(header);

            groupSkins.forEach(entry => {
                section.appendChild(this.createPresetRow(entry));
            });

            this.presetBrowserListElement.appendChild(section);
        });

        this.presetBrowserListElement.scrollTop = preserveScroll ? previousScrollTop : 0;
    }

    syncPresetBrowserSelection() {
        if (!this.presetBrowserListElement) {
            return;
        }

        const rows = this.presetBrowserListElement.querySelectorAll(".presetBrowserRow");
        if (!rows.length) {
            this.renderPresetBrowser();
            return;
        }

        const activeIndex = String(this.skins.indexOf(this.currentSkin));
        rows.forEach(row => {
            const isActive = row.dataset.index === activeIndex;
            row.classList.toggle("is-active", isActive);
            row.setAttribute("aria-selected", isActive ? "true" : "false");
        });
    }

    getFilteredPresetSkins() {
        const query = this.cleanText(this.presetSearchElement?.value).toLocaleLowerCase();
        const sourceFilter = this.presetSourceFilterElement?.value || "all";
        const compatibilityFilter = this.presetCompatibilityFilterElement?.value || "all";

        return this.skins
            .map((skin, index) => ({ skin, index }))
            .filter(entry => sourceFilter === "all" || this.getSkinSourceKey(entry.skin) === sourceFilter)
            .filter(entry => this.matchesCompatibilityFilter(entry.skin, compatibilityFilter))
            .filter(entry => {
                if (!query) {
                    return true;
                }

                const compat = this.getSkinCompatibilityInfo(entry.skin);
                const tagsText = Array.isArray(entry.skin.tags) ? entry.skin.tags.join(" ") : "";

                return [
                    entry.skin.name,
                    entry.skin.description,
                    entry.skin.author,
                    tagsText,
                    compat.layoutLabel,
                    compat.versionLabel,
                    compat.testedUpTo,
                    this.getSkinSourceLabel(entry.skin)
                ].some(value => this.cleanText(value).toLocaleLowerCase().includes(query));
            });
    }

    getPresetGroups() {
        return [
            ...(this.currentSetupSkin ? [{ key: "current", label: "Current setup" }] : []),
            { key: "official", label: "Official" },
            ...(this.importedSkins.length ? [{ key: "imported", label: "Imported skins" }] : []),
            ...this.skinSources
                .filter(source => source && source.enabled !== false)
                .map(source => ({
                    key: `source:${source.id}`,
                    label: source.name
                }))
        ];
    }

    createPresetRow(entry) {
        const { skin, index } = entry;
        const row = document.createElement("button");
        row.type = "button";
        row.className = "presetBrowserRow";
        row.dataset.index = String(index);
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", skin === this.currentSkin ? "true" : "false");
        row.classList.toggle("is-active", skin === this.currentSkin);

        const thumbnail = this.createPresetThumbnail(skin);
        const body = document.createElement("span");
        body.className = "presetBrowserRowBody";

        const header = document.createElement("span");
        header.className = "presetBrowserRowHeader";

        const title = document.createElement("span");
        title.className = "presetBrowserRowTitle";
        title.textContent = this.getSkinDisplayName(skin);
        header.appendChild(title);

        const compatInfo = this.getSkinCompatibilityInfo(skin);
        if (compatInfo.hasMetadata) {
            const badges = document.createElement("span");
            badges.className = "presetBrowserRowBadges";

            if (compatInfo.layoutLabel) {
                const layoutBadge = document.createElement("span");
                layoutBadge.className = `compatBadge compatBadge-${compatInfo.tone}`;
                layoutBadge.textContent = compatInfo.layoutLabel;
                badges.appendChild(layoutBadge);
            }

            if (compatInfo.versionLabel) {
                const versionBadge = document.createElement("span");
                const isOutdated = compatInfo.testedForServer === false;
                versionBadge.className = `compatBadge compatBadge-version${isOutdated ? " compatBadge-outdated" : ""}`;
                versionBadge.textContent = compatInfo.versionLabel;
                badges.appendChild(versionBadge);
            }

            header.appendChild(badges);
        }

        const meta = document.createElement("span");
        meta.className = "presetBrowserRowMeta";
        const metaParts = [this.getSkinSourceLabel(skin)];
        if (skin.author) {
            metaParts.push(`by ${skin.author}`);
        }
        metaParts.push(this.formatSkinCustomizationSummary(skin));
        meta.textContent = metaParts.join(" · ");

        const description = document.createElement("span");
        description.className = "presetBrowserRowDescription";
        description.textContent = this.cleanText(skin.description) || "No description.";

        body.appendChild(header);
        body.appendChild(meta);
        body.appendChild(description);
        row.appendChild(thumbnail);
        row.appendChild(body);
        row.addEventListener("click", () => this.selectSkinByIndex(index));

        return row;
    }

    createPresetThumbnail(skin) {
        const thumbnail = document.createElement("span");
        thumbnail.className = "presetBrowserThumb";

        const preview = Array.isArray(skin?.previews)
            ? skin.previews.find(item => item && item.url)
            : null;

        if (preview) {
            const image = document.createElement("img");
            image.src = preview.url;
            image.alt = "";
            image.loading = "lazy";
            thumbnail.appendChild(image);
            return thumbnail;
        }

        thumbnail.classList.add("presetBrowserThumb-empty");
        thumbnail.textContent = this.getSkinDisplayName(skin).slice(0, 1).toUpperCase();
        return thumbnail;
    }

    createPresetEmptyState() {
        const emptyState = document.createElement("div");
        emptyState.className = "presetBrowserEmpty";
        emptyState.textContent = "No skins found.";
        return emptyState;
    }

    selectSkinByIndex(index, { rerenderPresetList = false, preserveScroll = true } = {}) {
        if (!this.skins[index]) {
            return;
        }

        this.selectElement.value = String(index);
        this.currentSkin = this.skins[index];
        this.showSkin({ rerenderPresetList, preserveScroll });
        console.log(`Skin changed to: ${this.currentSkin.name}`);
    }

    handlePresetFilterChanged() {
        const visibleSkins = this.getFilteredPresetSkins();
        const selectedIsVisible = visibleSkins.some(entry => entry.skin === this.currentSkin);

        if (visibleSkins.length && !selectedIsVisible) {
            this.selectSkinByIndex(visibleSkins[0].index, { rerenderPresetList: true, preserveScroll: false });
            return;
        }

        this.renderPresetBrowser({ preserveScroll: false });
        this.setApplyButtonState({ disabled: !visibleSkins.length });
    }

    getSkinSourceKey(skin) {
        if (skin?.isCurrentSetup || skin?.sourceType === "current") {
            return "current";
        }

        if (skin?.isImported || skin?.sourceType === "imported") {
            return "imported";
        }

        if (skin?.sourceType === "source" && skin.sourceId) {
            return `source:${skin.sourceId}`;
        }

        if (skin?.sourceType === "official" || skin?.sourceType === "bundled") {
            return "official";
        }

        return "official";
    }

    getSkinSourceLabel(skin) {
        if (skin?.isCurrentSetup || skin?.sourceType === "current") {
            return "Current setup";
        }

        if (skin?.isImported || skin?.sourceType === "imported") {
            return "Imported skins";
        }

        if (skin?.sourceName) {
            return skin.sourceName;
        }

        return "Official";
    }

    showOfficialManifestStatus() {
        const officialStatus = this.getOfficialManifestStatus();
        if (!officialStatus) {
            this.setPresetBrowserStatus("");
            return;
        }

        this.setPresetBrowserStatus(officialStatus.message, officialStatus.state);
    }

    getOfficialManifestStatus() {
        return this.officialManifestStatus;
    }

    createOfficialManifestStatus(manifest) {
        if (!manifest || manifest.loadMode === "remote") {
            return null;
        }

        if (manifest.loadMode === "cache") {
            return {
                message: "Official manifest unavailable. Using cached catalog.",
                state: "idle"
            };
        }

        if (manifest.loadMode === "backup") {
            return {
                message: "Official manifest unavailable. Using bundled backup.",
                state: "idle"
            };
        }

        if (manifest.loadMessage) {
            return {
                message: manifest.loadMessage,
                state: "error"
            };
        }

        return null;
    }

    getSkinDisplayName(skin) {
        if (skin?.isCurrentSetup) {
            return this.extractSkinBaseName(skin.name);
        }

        return skin?.name || "Unnamed skin";
    }

    getSkinCustomizationCounts(skin) {
        const categories = Array.isArray(skin?.categories) ? skin.categories : [];
        let totalCount = 0;
        let skinOptionCount = 0;

        categories.forEach(category => {
            const count = Array.isArray(category?.controls) ? category.controls.length : 0;
            totalCount += count;
            if (category?.name !== "Custom CSS") {
                skinOptionCount += count;
            }
        });

        return {
            totalCount,
            skinOptionCount,
            hasSkinOptions: skinOptionCount > 0
        };
    }

    formatSkinCustomizationSummary(skin) {
        const { skinOptionCount } = this.getSkinCustomizationCounts(skin);
        if (skinOptionCount > 0) {
            return `${skinOptionCount} ${skinOptionCount === 1 ? "option" : "options"} + CSS`;
        }

        return "Custom CSS";
    }

    setWorkspaceTab(tab) {
        const normalizedTab = tab === "customize" ? "customize" : "presets";
        this.activeWorkspaceTab = normalizedTab;

        if (this.shellElement) {
            this.shellElement.dataset.workspaceTab = normalizedTab;
        }

        const isPresets = normalizedTab === "presets";
        if (this.workspaceTabPresetsElement) {
            this.workspaceTabPresetsElement.classList.toggle("is-active", isPresets);
            this.workspaceTabPresetsElement.setAttribute("aria-selected", isPresets ? "true" : "false");
        }

        if (this.workspaceTabCustomizeElement) {
            this.workspaceTabCustomizeElement.classList.toggle("is-active", !isPresets);
            this.workspaceTabCustomizeElement.setAttribute("aria-selected", !isPresets ? "true" : "false");
        }

        if (this.presetBrowserPanelElement) {
            this.presetBrowserPanelElement.hidden = !isPresets;
        }

        if (this.customizePanelBannerElement) {
            this.customizePanelBannerElement.hidden = isPresets;
        }

        this.updateWorkspaceModeButton();
    }

    updateWorkspaceModeButton() {
        if (!this.workspaceModeButton) {
            return;
        }

        const hasSkin = Boolean(this.currentSkin);
        this.workspaceModeButton.disabled = !hasSkin;

        if (!this.workspaceModeButtonLabel) {
            return;
        }

        if (this.activeWorkspaceTab === "customize") {
            this.workspaceModeButtonLabel.textContent = "← Presets";
            return;
        }

        if (!hasSkin) {
            this.workspaceModeButtonLabel.textContent = "Customize";
            return;
        }

        const { totalCount } = this.getSkinCustomizationCounts(this.currentSkin);
        this.workspaceModeButtonLabel.textContent = totalCount > 0
            ? `Customize (${totalCount}) →`
            : "Customize →";
    }

    renderSelectedSkinSummary() {
        const skin = this.currentSkin;
        const counts = this.getSkinCustomizationCounts(skin);

        if (this.workspaceCustomizeCountElement) {
            this.workspaceCustomizeCountElement.textContent = String(counts.totalCount);
        }

        if (this.workspaceTabCustomizeElement) {
            this.workspaceTabCustomizeElement.disabled = !skin;
        }

        if (this.selectedSkinThumbElement) {
            this.clearElement(this.selectedSkinThumbElement);
            this.selectedSkinThumbElement.classList.remove("presetBrowserThumb-empty");

            const preview = Array.isArray(skin?.previews)
                ? skin.previews.find(item => item && item.url)
                : null;

            if (preview) {
                const image = document.createElement("img");
                image.src = preview.url;
                image.alt = "";
                image.loading = "lazy";
                this.selectedSkinThumbElement.appendChild(image);
            } else {
                this.selectedSkinThumbElement.classList.add("presetBrowserThumb-empty");
                this.selectedSkinThumbElement.textContent = skin
                    ? this.getSkinDisplayName(skin).slice(0, 1).toUpperCase()
                    : "?";
            }
        }

        if (this.selectedSkinNameElement) {
            this.selectedSkinNameElement.textContent = skin
                ? this.getSkinDisplayName(skin)
                : "No skin selected";
        }

        if (this.selectedSkinBadgesElement) {
            this.clearElement(this.selectedSkinBadgesElement);
            const compatInfo = this.getSkinCompatibilityInfo(skin);
            if (skin && compatInfo.hasMetadata) {
                if (compatInfo.layoutLabel) {
                    const layoutBadge = document.createElement("span");
                    layoutBadge.className = `compatBadge compatBadge-${compatInfo.tone}`;
                    layoutBadge.textContent = compatInfo.layoutLabel;
                    this.selectedSkinBadgesElement.appendChild(layoutBadge);
                }

                if (compatInfo.versionLabel) {
                    const versionBadge = document.createElement("span");
                    const isOutdated = compatInfo.testedForServer === false;
                    versionBadge.className = `compatBadge compatBadge-version${isOutdated ? " compatBadge-outdated" : ""}`;
                    versionBadge.textContent = compatInfo.versionLabel;
                    this.selectedSkinBadgesElement.appendChild(versionBadge);
                }
            }
        }

        if (this.selectedSkinMetaElement) {
            if (!skin) {
                this.selectedSkinMetaElement.textContent = "";
            } else {
                const metaParts = [this.getSkinSourceLabel(skin)];
                if (skin.author) {
                    metaParts.push(`by ${skin.author}`);
                }
                metaParts.push(this.formatSkinCustomizationSummary(skin));
                this.selectedSkinMetaElement.textContent = metaParts.join(" · ");
            }
        }

        if (this.customizePanelHintElement) {
            if (!skin) {
                this.customizePanelHintElement.textContent = "Select a preset to customize it.";
            } else if (counts.hasSkinOptions) {
                this.customizePanelHintElement.textContent =
                    `Tuning ${this.getSkinDisplayName(skin)} — changes update the live preview immediately.`;
            } else {
                this.customizePanelHintElement.textContent =
                    `${this.getSkinDisplayName(skin)} has no preset controls, but you can still add Custom CSS below.`;
            }
        }

        this.updateWorkspaceModeButton();
    }

    showSkin({ rerenderPresetList = true, preserveScroll = true } = {}) {
        if (!this.currentSkin) {
            return;
        }

        if (rerenderPresetList) {
            this.renderPresetBrowser({ preserveScroll });
        } else {
            this.syncPresetBrowserSelection();
        }
        this.renderSkinDescription();
        this.renderSelectedSkinSummary();
        this.parkShareTools();
        this.updateExportDefaults();
        this.optionsElement.innerHTML = this.currentSkin.generateHTML();
        this.currentSkin.attachEventListeners();
        this.setupPreviewSection();
        this.attachAutoPreviewListeners();
        this.setApplyButtonState();
    }

    setupPreviewSection() {
        this.previewState = {
            index: 0,
            count: this.getPreviewPageCount()
        };

        this.previewTrack = document.getElementById("skinPreviewTrack");
        this.previewDots = Array.from(document.querySelectorAll(".previewDot"));
        this.previewCaption = document.getElementById("skinPreviewCaption");
        this.previewNavButtons = Array.from(document.querySelectorAll(".previewNav"));
        this.previewSection = document.querySelector(".previewSection");
        this.livePreviewExpandButton = document.getElementById("livePreviewExpand");
        this.livePreviewContainer = document.getElementById("livePreviewShell");
        this.livePreviewFrame = document.getElementById("skinLivePreviewFrame");
        this.previewColumn = document.querySelector("#skinManagerPage .previewColumn");
        this.livePreviewAuto = null;
        this.livePreviewRoute = null;
        this.livePreviewItemId = null;

        this.setPreviewExpanded(false);
        this.bindCarouselEvents();
        this.bindLivePreviewEvents();
        this.setPreviewSlide(0);
        this.resetLivePreview(true);
        this.refreshLivePreview({ auto: true });
        this.placeShareTools();
    }

    getPreviewPageCount() {
        const previewCount = Array.isArray(this.currentSkin?.previews)
            ? this.currentSkin.previews.length
            : 0;

        return Math.ceil(previewCount / 2);
    }

    parkShareTools() {
        if (!this.shareToolsElement || !this.shareParkingElement) {
            return;
        }

        if (!this.shareParkingElement.contains(this.shareToolsElement)) {
            this.shareParkingElement.appendChild(this.shareToolsElement);
        }
    }

    placeShareTools() {
        if (!this.shareToolsElement) {
            return;
        }

        if (!this.previewColumn) {
            this.parkShareTools();
            return;
        }

        const gallery = this.previewColumn.querySelector(".previewsContainer");
        if (gallery) {
            gallery.insertAdjacentElement("afterend", this.shareToolsElement);
            return;
        }

        this.previewColumn.appendChild(this.shareToolsElement);
    }

    bindCarouselEvents() {
        if (!this.previewTrack || this.previewState.count <= 0) {
            this.updatePreviewCaption(null);
            return;
        }

        this.previewNavButtons.forEach(button => {
            button.addEventListener("click", () => {
                const direction = button.dataset.action === "next" ? 1 : -1;
                this.setPreviewSlide(this.previewState.index + direction);
            });
        });

        this.previewDots.forEach(dot => {
            dot.addEventListener("click", () => {
                const dotIndex = parseInt(dot.dataset.index, 10);
                if (!Number.isNaN(dotIndex)) {
                    this.setPreviewSlide(dotIndex);
                }
            });
        });
    }

    setPreviewSlide(newIndex) {
        if (!this.previewTrack || this.previewState.count <= 0) {
            this.updatePreviewCaption(null);
            return;
        }

        const count = this.previewState.count;
        const normalizedIndex = ((newIndex % count) + count) % count;
        this.previewState.index = normalizedIndex;

        const offset = normalizedIndex * 100;
        this.previewTrack.style.transform = `translateX(-${offset}%)`;

        this.previewDots.forEach(dot => {
            const dotIndex = parseInt(dot.dataset.index, 10);
            dot.classList.toggle("is-active", dotIndex === normalizedIndex);
        });

        const pagePreviews = Array.isArray(this.currentSkin?.previews)
            ? this.currentSkin.previews.slice(normalizedIndex * 2, normalizedIndex * 2 + 2)
            : [];
        this.updatePreviewCaption(pagePreviews, normalizedIndex, count);
    }

    updatePreviewCaption(previews, index = 0, total = 0) {
        if (!this.previewCaption) {
            return;
        }

        if (!Array.isArray(previews) || !previews.length) {
            this.previewCaption.textContent = this.currentSkin?.description || "No description available.";
            return;
        }

        const positionText = total ? `${index + 1}/${total}` : "";
        const label = previews
            .map(preview => preview?.name || "Preview")
            .filter(Boolean)
            .join(" / ");
        this.previewCaption.textContent = positionText
            ? `${label} - ${positionText}`
            : label;
    }

    attachAutoPreviewListeners() {
        if (!this.optionsElement) {
            return;
        }

        if (this.optionChangeHandler) {
            this.optionsElement.removeEventListener("input", this.optionChangeHandler);
            this.optionsElement.removeEventListener("change", this.optionChangeHandler);
        }

        this.optionChangeHandler = () => this.handleOptionsChanged();
        this.optionsElement.addEventListener("input", this.optionChangeHandler);
        this.optionsElement.addEventListener("change", this.optionChangeHandler);
    }

    handleOptionsChanged() {
        this.scheduleLivePreviewUpdate();
    }

    scheduleLivePreviewUpdate() {
        if (this.livePreviewTimer) {
            clearTimeout(this.livePreviewTimer);
        }

        this.livePreviewTimer = setTimeout(() => {
            this.refreshLivePreview({ auto: true });
        }, 180);
    }

    bindLivePreviewEvents() {
        if (this.livePreviewExpandButton) {
            this.livePreviewExpandButton.addEventListener("click", () => {
                this.setPreviewExpanded(!this.previewExpanded);
            });
        }

        if (!this.previewKeydownHandler) {
            this.previewKeydownHandler = (event) => {
                if (
                    (event.key === "f" || event.key === "F")
                    && !event.ctrlKey
                    && !event.altKey
                    && !event.metaKey
                    && !this.isEditableEventTarget(event.target)
                    && this.isMainPageVisible()
                    && this.livePreviewContainer
                ) {
                    event.preventDefault();
                    this.setPreviewExpanded(!this.previewExpanded);
                    return;
                }

                if (event.key === "Escape" && this.previewExpanded) {
                    this.setPreviewExpanded(false);
                }
            };

            document.addEventListener("keydown", this.previewKeydownHandler);
        }
    }

    isEditableEventTarget(target) {
        if (!target || target.nodeType !== 1) {
            return false;
        }

        if (target.isContentEditable) {
            return true;
        }

        return Boolean(target.closest && target.closest("input, textarea, select, [contenteditable]"));
    }

    isMainPageVisible() {
        const page = document.getElementById("skinManagerPage");
        return Boolean(page && !page.classList.contains("hide") && page.offsetParent !== null);
    }

    refreshLivePreview({ auto = false } = {}) {
        if (!this.livePreviewFrame || !this.currentSkin) {
            return;
        }

        const css = this.currentSkin.generateCSS();
        const targetUrl = this.buildLivePreviewUrl();

        if (this.livePreviewCurrentUrl === targetUrl && this.livePreviewFrame.contentDocument) {
            this.injectCssIntoFrame(css);
            return;
        }

        this.livePreviewCurrentUrl = targetUrl;
        this.disconnectLivePreviewObserver();
        this.livePreviewFrame.removeAttribute("srcdoc");
        this.livePreviewFrame.src = targetUrl;
        this.livePreviewFrame.onload = () => this.injectCssIntoFrame(css);

        if (!auto) {
            console.log(`Live preview applied for: ${this.currentSkin.name}`);
        }
    }

    resetLivePreview(skipAutoRefresh = false) {
        if (!this.livePreviewFrame) {
            return;
        }

        this.livePreviewCurrentUrl = null;
        this.clearInjectedCss();
        if (!skipAutoRefresh) {
            this.refreshLivePreview({ auto: true });
        }
    }

    buildLivePreviewUrl() {
        return "/web/#/home";
    }

    injectCssIntoFrame(css) {
        if (!this.livePreviewFrame) {
            return;
        }

        try {
            const doc = this.livePreviewFrame.contentDocument;
            if (!doc) {
                return;
            }

            this.removeExistingCustomCss(doc);
            this.startLivePreviewObserver(doc);
            const targetHead = doc.head || doc.getElementsByTagName("head")[0] || doc.documentElement;
            let styleTag = doc.getElementById("skinManagerLiveCss");
            if (!styleTag) {
                styleTag = doc.createElement("style");
                styleTag.id = "skinManagerLiveCss";
                targetHead.appendChild(styleTag);
            }

            styleTag.textContent = css || "/* Live preview without CSS */";
        } catch (error) {
            console.warn("Could not inject CSS into the live preview", error);
        }
    }

    clearInjectedCss() {
        if (!this.livePreviewFrame || !this.livePreviewFrame.contentDocument) {
            return;
        }

        const styleTag = this.livePreviewFrame.contentDocument.getElementById("skinManagerLiveCss");
        if (styleTag && styleTag.parentNode) {
            styleTag.parentNode.removeChild(styleTag);
        }
    }

    startLivePreviewObserver(doc) {
        this.disconnectLivePreviewObserver();
        const target = doc.getElementById("reactRoot") || doc.body || doc.documentElement;
        if (!target || typeof MutationObserver === "undefined") {
            return;
        }

        const observer = new MutationObserver(mutations => {
            mutations.forEach(mutation => {
                mutation.addedNodes.forEach(node => this.stripStyleNodes(node));
            });
        });

        observer.observe(target, { childList: true, subtree: true });
        this.livePreviewObserver = observer;
    }

    disconnectLivePreviewObserver() {
        if (this.livePreviewObserver) {
            this.livePreviewObserver.disconnect();
            this.livePreviewObserver = null;
        }
    }

    removeExistingCustomCss(doc) {
        const targets = [
            doc.getElementById("reactRoot"),
            doc.body
        ].filter(Boolean);

        targets.forEach(node => this.stripStyleNodes(node));
    }

    stripStyleNodes(node) {
        if (!node || node.nodeType !== 1) {
            return;
        }

        if (node.tagName === "STYLE" && node.id !== "skinManagerLiveCss") {
            node.parentNode && node.parentNode.removeChild(node);
            return;
        }

        const styles = node.querySelectorAll("style");
        styles.forEach(style => {
            if (style.id !== "skinManagerLiveCss" && style.parentNode) {
                style.parentNode.removeChild(style);
            }
        });
    }

    setPreviewExpanded(expanded) {
        this.previewExpanded = Boolean(expanded);
        document.body?.classList.toggle("skinPreviewFullscreenActive", this.previewExpanded);

        if (!this.livePreviewContainer) {
            return;
        }

        this.livePreviewContainer.dataset.expanded = this.previewExpanded ? "true" : "false";
        if (this.previewExpanded) {
            this.livePreviewContainer.setAttribute("role", "dialog");
            this.livePreviewContainer.setAttribute("aria-modal", "true");
        } else {
            this.livePreviewContainer.removeAttribute("role");
            this.livePreviewContainer.removeAttribute("aria-modal");
        }

        if (this.livePreviewExpandButton) {
            this.livePreviewExpandButton.setAttribute("aria-pressed", this.previewExpanded ? "true" : "false");
            this.livePreviewExpandButton.setAttribute(
                "aria-label",
                this.previewExpanded ? "Exit fullscreen" : "Fullscreen"
            );
            this.livePreviewExpandButton.setAttribute(
                "title",
                this.previewExpanded ? "Exit fullscreen" : "Fullscreen (F)"
            );

            const icon = this.livePreviewExpandButton.querySelector(".material-icons");
            if (icon) {
                icon.classList.toggle("fullscreen", !this.previewExpanded);
                icon.classList.toggle("fullscreen_exit", this.previewExpanded);
            }
        }
    }

    toggleDetailsField() {
        if (!this.livePreviewItemId || !this.livePreviewRoute) {
            return;
        }

        const isDetails = this.livePreviewRoute.value === "details";
        this.livePreviewItemId.disabled = !isDetails;
        this.livePreviewItemId.placeholder = isDetails
            ? "Demo item id (optional)"
            : "Not required for this route";
    }

    updateSkinInfo(index) {
        const skin = this.skins[index];
        if (!skin) {
            return;
        }

        this.descriptionElement.textContent = `Skin: ${skin.name}`;

        this.optionsElement.innerHTML = "";
        skin.categories.forEach(cat => {
            const div = document.createElement("div");
            div.textContent = cat;
            this.optionsElement.appendChild(div);
        });
    }

    changeSkin() {
        const selectedIndex = parseInt(this.selectElement.value, 10);
        if (Number.isNaN(selectedIndex) || !this.skins[selectedIndex]) {
            return;
        }

        this.selectSkinByIndex(selectedIndex);
    }

    renderSkinDescription() {
        if (!this.descriptionElement) {
            return;
        }

        const desc = this.currentSkin?.description;
        this.descriptionElement.textContent = desc && String(desc).trim()
            ? desc
            : "This skin does not provide a description.";

        this.renderSkinCompatibilityCallout();
    }

    renderSkinCompatibilityCallout() {
        if (!this.compatibilityCalloutElement) {
            return;
        }

        const info = this.getSkinCompatibilityInfo(this.currentSkin);
        if (!this.currentSkin || !info.hasMetadata) {
            this.compatibilityCalloutElement.hidden = true;
            this.clearElement(this.compatibilityCalloutElement);
            return;
        }

        this.clearElement(this.compatibilityCalloutElement);
        this.compatibilityCalloutElement.hidden = false;
        this.compatibilityCalloutElement.dataset.tone = info.tone;

        const summaryRow = document.createElement("div");
        summaryRow.className = "skinCompatibilityCallout-header";

        if (info.layoutLabel) {
            const layoutBadge = document.createElement("span");
            layoutBadge.className = `compatBadge compatBadge-${info.tone}`;
            layoutBadge.textContent = info.layoutLabel;
            summaryRow.appendChild(layoutBadge);
        }

        if (info.testedUpTo) {
            const versionText = document.createElement("span");
            versionText.className = "skinCompatibilityCallout-version";
            const shortServer = this.formatShortServerVersion();
            if (info.testedForServer === false && shortServer) {
                versionText.textContent = `Tested up to Jellyfin ${info.testedUpTo} (not yet verified on ${shortServer})`;
            } else {
                versionText.textContent = `Tested up to Jellyfin ${info.testedUpTo}`;
            }
            summaryRow.appendChild(versionText);
        }

        this.compatibilityCalloutElement.appendChild(summaryRow);

        if (info.note) {
            const noteEl = document.createElement("p");
            noteEl.className = "skinCompatibilityCallout-note";
            noteEl.textContent = info.note;
            this.compatibilityCalloutElement.appendChild(noteEl);
        }
    }




    async applyCurrentSkin() {
        if (!this.currentSkin) {
            return;
        }

        this.setApplyButtonState({ busy: true });

        try {
            const skinToApply = await this.prepareSkinForApply();
            const css = skinToApply.generateCSS();
            const serverConfig = await ApiClient.getServerConfiguration();
            await ApiClient.updateServerConfiguration(serverConfig);

            const brandingConfig = await ApiClient.getNamedConfiguration("branding");
            const existingCss = brandingConfig && typeof brandingConfig.CustomCss === "string"
                ? brandingConfig.CustomCss
                : "";

            if (existingCss && !this.configController.isManagedCss(existingCss)) {
                await this.configController.saveUserCss(existingCss);
            }

            brandingConfig.CustomCss = css;
            await ApiClient.updateNamedConfiguration("branding", brandingConfig);
            Dashboard.processServerConfigurationUpdateResult();

            const appliedSkinName = await this.configController.saveSkin(skinToApply);
            await this.configController.setSelectedSkin(appliedSkinName || skinToApply.name);
            await this.configController.invalidateBrandingCache();

            window.location.reload();
        } catch (error) {
            console.error("Error applying skin:", error);
            this.setApplyButtonState();
        }
    }

    async prepareSkinForApply() {
        return this.currentSkin;
    }

    initEventListeners() {
        this.setSkinButton.addEventListener("click", () => {
            if (this.currentSkin) {
                this.applyCurrentSkin();
            }
        });

        this.selectElement.addEventListener("change", () => {
            this.changeSkin();
        });

        if (this.presetSearchElement) {
            this.presetSearchElement.addEventListener("input", () => {
                this.handlePresetFilterChanged();
            });
        }

        if (this.presetSourceFilterElement) {
            this.presetSourceFilterElement.addEventListener("change", () => {
                this.handlePresetFilterChanged();
            });
        }

        if (this.presetCompatibilityFilterElement) {
            this.presetCompatibilityFilterElement.addEventListener("change", () => {
                this.handlePresetFilterChanged();
            });
        }

        if (this.workspaceTabPresetsElement) {
            this.workspaceTabPresetsElement.addEventListener("click", () => {
                this.setWorkspaceTab("presets");
            });
        }

        if (this.workspaceTabCustomizeElement) {
            this.workspaceTabCustomizeElement.addEventListener("click", () => {
                if (this.currentSkin) {
                    this.setWorkspaceTab("customize");
                }
            });
        }

        [this.workspaceTabPresetsElement, this.workspaceTabCustomizeElement].forEach(tabButton => {
            if (!tabButton) {
                return;
            }
            tabButton.addEventListener("keydown", event => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
                    return;
                }
                event.preventDefault();
                const nextTab = this.activeWorkspaceTab === "presets" ? "customize" : "presets";
                if (nextTab === "customize" && !this.currentSkin) {
                    return;
                }
                this.setWorkspaceTab(nextTab);
                const targetButton = nextTab === "presets"
                    ? this.workspaceTabPresetsElement
                    : this.workspaceTabCustomizeElement;
                targetButton?.focus();
            });
        });

        if (this.workspaceModeButton) {
            this.workspaceModeButton.addEventListener("click", () => {
                if (!this.currentSkin) {
                    return;
                }
                const nextTab = this.activeWorkspaceTab === "presets" ? "customize" : "presets";
                this.setWorkspaceTab(nextTab);
            });
        }

        if (this.exportDownloadButton) {
            this.exportDownloadButton.addEventListener("click", () => {
                this.downloadCurrentSkinExport();
            });
        }

        if (this.exportCopyButton) {
            this.exportCopyButton.addEventListener("click", () => {
                this.copyCurrentSkinExport();
            });
        }

        if (!this.libraryChangedHandler) {
            this.libraryChangedHandler = event => {
                if (event?.detail?.kind === "officialManifest" && event.detail.manifest) {
                    this.applyOfficialManifestUpdate(event.detail.manifest).catch(error => {
                        console.warn("Could not apply refreshed official manifest:", error);
                    });
                    return;
                }

                this.refreshLibraryState();
            };
            document.addEventListener("skinmanager-librarychanged", this.libraryChangedHandler);
        }

        if (!this.viewShowHandler) {
            this.viewShowHandler = event => {
                if (event.target && event.target.id === "skinManagerPage") {
                    this.refreshLibraryState();
                }
            };
            document.addEventListener("viewshow", this.viewShowHandler);
        }
    }

    updateExportDefaults() {
        if (!this.currentSkin) {
            return;
        }

        if (this.exportNameElement) {
            this.exportNameElement.value = this.getShareableSkinName(this.currentSkin);
        }

        if (this.exportDescriptionElement) {
            this.exportDescriptionElement.value = this.currentSkin.description || "";
        }

        this.setExportStatus("", "idle");
    }

    getShareableSkinName(skin) {
        const name = this.extractSkinBaseName(skin?.name || "");
        return name.replace(/\s+\(imported\)$/i, "") || "Shared skin";
    }

    createCurrentSkinExportText() {
        if (!this.currentSkin) {
            throw new Error("Select a skin before exporting.");
        }

        const exportData = this.configController.createSkinExport(this.currentSkin, {
            name: this.exportNameElement?.value,
            description: this.exportDescriptionElement?.value
        });

        return this.configController.serializeSkinExport(exportData);
    }

    downloadCurrentSkinExport() {
        try {
            const exportText = this.createCurrentSkinExportText();
            const exportName = this.exportNameElement?.value || this.currentSkin?.name || "skin";
            const filename = `${this.toSafeFilename(exportName)}.skinmanager.json`;
            const blob = new Blob([exportText], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            this.setExportStatus(`Exported as ${filename}.`, "success");
        } catch (error) {
            console.error("Unable to export skin:", error);
            this.setExportStatus(error.message || "Unable to export this skin.", "error");
        }
    }

    async copyCurrentSkinExport() {
        try {
            const exportText = this.createCurrentSkinExportText();
            await this.copyText(exportText);
            this.setExportStatus("Export JSON copied to clipboard.", "success");
        } catch (error) {
            console.error("Unable to copy skin export:", error);
            this.setExportStatus(error.message || "Unable to copy the export.", "error");
        }
    }

    async copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return;
        }

        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "readonly");
        textarea.style.position = "fixed";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.select();

        const copied = document.execCommand("copy");
        textarea.remove();

        if (!copied) {
            throw new Error("Clipboard access is not available in this browser.");
        }
    }

    setExportStatus(message, state = "idle") {
        if (!this.exportStatusElement) {
            return;
        }

        this.exportStatusElement.textContent = message || "";
        this.exportStatusElement.dataset.state = state;
    }

    setPresetBrowserStatus(message, state = "idle") {
        if (!this.presetBrowserStatusElement) {
            return;
        }

        this.presetBrowserStatusElement.textContent = message || "";
        this.presetBrowserStatusElement.dataset.state = state;
    }

    clearElement(element) {
        while (element && element.firstChild) {
            element.removeChild(element.firstChild);
        }
    }

    cleanText(value) {
        return typeof value === "string" ? value.trim() : "";
    }

    toSafeFilename(name) {
        const safeName = String(name || "skin")
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");

        return safeName || "skin";
    }
};

window.MainController = MainController;
