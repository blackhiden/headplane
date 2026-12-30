package config

import (
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"

	"tailscale.com/tailcfg"
)

func loadTestConfig(t *testing.T, tailscaleNetNS string) *Config {
	t.Helper()

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
	t.Cleanup(server.Close)

	t.Setenv(DebugEnv, "false")
	t.Setenv(HostnameEnv, "headplane-agent")
	t.Setenv(TSControlURLEnv, server.URL)
	t.Setenv(TSAuthKeyEnv, "test-auth-key")
	t.Setenv(TSNetNSEnv, tailscaleNetNS)
	t.Setenv(WorkDirEnv, t.TempDir())

	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load() returned an error: %v", err)
	}

	return cfg
}

func TestLoadTailscaleNetNSEnabledByDefault(t *testing.T) {
	cfg := loadTestConfig(t, "")
	if !cfg.TSNetNS {
		t.Fatal("TSNetNS is false, want true")
	}
}

func TestLoadTailscaleNetNSDisabled(t *testing.T) {
	cfg := loadTestConfig(t, "false")
	if cfg.TSNetNS {
		t.Fatal("TSNetNS is true, want false")
	}
}

// Headscale refuses /key below its minimum capability version, so the probe
// has to ask with the version tsnet itself will use.
func TestCheckControlAsksWithCurrentCapabilityVersion(t *testing.T) {
	var got string

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = r.URL.Query().Get("v")
		w.WriteHeader(http.StatusOK)
	}))
	t.Cleanup(server.Close)

	if err := CheckControl(&Config{TSControlURL: server.URL}); err != nil {
		t.Fatalf("CheckControl() returned an error: %v", err)
	}

	if want := strconv.Itoa(int(tailcfg.CurrentCapabilityVersion)); got != want {
		t.Fatalf("CheckControl() asked with v=%s, want %s", got, want)
	}
}
