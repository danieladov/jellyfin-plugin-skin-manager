using MediaBrowser.Model.Plugins;
using System;

namespace Jellyfin.Plugin.SkinManager.Configuration
{
    public class PluginConfiguration : BasePluginConfiguration
    {
        public string selectedSkin { get; set; }
        public string[] skinHistory { get; set; }
        public string[] userCssHistory { get; set; }
        public string[] importedSkins { get; set; }
        public string[] skinSources { get; set; }
        public string officialManifestCache { get; set; }
        public string officialManifestCachedAt { get; set; }
        public string officialManifestStatus { get; set; }
        public string officialManifestMessage { get; set; }
        public string officialManifestLastCheckedAt { get; set; }
        public int officialManifestSkinCount { get; set; }
        public string officialManifestLoadMode { get; set; }

        public PluginConfiguration()
        {
            selectedSkin = "";
            skinHistory = Array.Empty<string>();
            userCssHistory = Array.Empty<string>();
            importedSkins = Array.Empty<string>();
            skinSources = Array.Empty<string>();
            officialManifestCache = "";
            officialManifestCachedAt = "";
            officialManifestStatus = "";
            officialManifestMessage = "";
            officialManifestLastCheckedAt = "";
            officialManifestSkinCount = 0;
            officialManifestLoadMode = "";
        }
    }
}
