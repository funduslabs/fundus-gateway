{{/* Chart name, `service-mcp-gateway` unless overridden. */}}
{{- define "service-mcp-gateway.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/* Name of the gateway's resources: `<release>-service-mcp-gateway`. */}}
{{- define "service-mcp-gateway.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $name := default .Chart.Name .Values.nameOverride }}
{{- if contains $name .Release.Name }}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}
{{- end }}

{{/*
`<fullname>-<suffix>` in at most 63 characters. When it does not fit, the
full name is shortened and a hash of it added, so that the suffix always
stays and names stay distinct (as fundus-platform does).
*/}}
{{- define "service-mcp-gateway.suffixed" -}}
{{- $fullname := include "service-mcp-gateway.fullname" .root }}
{{- if le (add (len $fullname) (len .suffix) 1) 63 }}
{{- printf "%s-%s" $fullname .suffix }}
{{- else }}
{{- $base := $fullname | trunc (int (sub 63 (add (len .suffix) 8))) | trimSuffix "-" }}
{{- printf "%s-%s-%s" $base (sha256sum $fullname | trunc 6) .suffix }}
{{- end }}
{{- end }}

{{- define "service-mcp-gateway.labels" -}}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{ include "service-mcp-gateway.selectorLabels" . }}
app.kubernetes.io/version: {{ .Values.image.tag | default .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/part-of: fundus
{{- end }}

{{- define "service-mcp-gateway.selectorLabels" -}}
app.kubernetes.io/name: {{ include "service-mcp-gateway.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/component: gateway
{{- end }}

{{/* Labels of a further component of the chart; `.root` is the chart context. */}}
{{- define "service-mcp-gateway.componentLabels" -}}
helm.sh/chart: {{ printf "%s-%s" .root.Chart.Name .root.Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{ include "service-mcp-gateway.componentSelectorLabels" . }}
app.kubernetes.io/managed-by: {{ .root.Release.Service }}
app.kubernetes.io/part-of: fundus
{{- end }}

{{- define "service-mcp-gateway.componentSelectorLabels" -}}
app.kubernetes.io/name: {{ include "service-mcp-gateway.name" .root }}
app.kubernetes.io/instance: {{ .root.Release.Name }}
app.kubernetes.io/component: {{ .component }}
{{- end }}

{{- define "service-mcp-gateway.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}
{{- default (include "service-mcp-gateway.fullname" .) .Values.serviceAccount.name }}
{{- else }}
{{- default "default" .Values.serviceAccount.name }}
{{- end }}
{{- end }}

{{- define "service-mcp-gateway.image" -}}
{{- if .Values.image.digest }}
{{- printf "%s@%s" .Values.image.repository .Values.image.digest }}
{{- else }}
{{- printf "%s:%s" .Values.image.repository (.Values.image.tag | default .Chart.AppVersion) }}
{{- end }}
{{- end }}

{{/* Secret with the gateway's certificate of the internal authority: the operator's or cert-manager's. */}}
{{- define "service-mcp-gateway.tlsSecretName" -}}
{{- .Values.tls.existingSecret | default (include "service-mcp-gateway.suffixed" (dict "root" . "suffix" "tls")) }}
{{- end }}

{{/* Where the gateway's certificate is mounted; the section's `http.tls` names its files. */}}
{{- define "service-mcp-gateway.tlsFiles" -}}
{{- toJson (dict "certificateFile" "/etc/fundus-tls/tls.crt" "privateKeyFile" "/etc/fundus-tls/tls.key" "authorityFile" "/etc/fundus-tls/ca.crt") }}
{{- end }}

{{/* Secret with the gateway's secrets (`secrets.existingSecret`, templated). */}}
{{- define "service-mcp-gateway.secretName" -}}
{{- tpl (required "secrets.existingSecret is required (README: Secrets)" .Values.secrets.existingSecret) . }}
{{- end }}

{{/*
The issuer of the gateway's certificate: `tls.issuerRef`, else the
platform's `global.fundus.mtls.issuerRef` (templated).
*/}}
{{- define "service-mcp-gateway.issuerRef" -}}
{{- $ref := deepCopy .Values.tls.issuerRef }}
{{- if not $ref.name }}
{{- $ref = deepCopy .Values.global.fundus.mtls.issuerRef }}
{{- end }}
{{- $_ := set $ref "name" (tpl (required "global.fundus.mtls.issuerRef.name is required with tls.enabled" $ref.name) .) }}
{{- toJson $ref }}
{{- end }}

{{/*
Name of a deployable of fundus-platform in the same release
(`.name`: `service-platform` or `service-gateway`), as its chart derives it
without a name override.
*/}}
{{- define "service-mcp-gateway.platformDeployable" -}}
{{- if contains .name .root.Release.Name }}
{{- .root.Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .root.Release.Name .name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}

{{/*
The gateway's section `products.mcp-gateway` of its fundus.config.yaml:
what the chart derives (secret references to the variables of the
Deployment, the master key file, the files of its certificate, the
platform's internal address and the way out of the platform's gateway in
the same release, the Prometheus endpoint), with `.Values.config` merged
over it. `{{ … }}` in values is rendered.
*/}}
{{- define "service-mcp-gateway.section" -}}
{{- $scheme := ternary "https" "http" .Values.tls.enabled }}
{{- $wayOut := include "service-mcp-gateway.platformDeployable" (dict "root" . "name" "service-gateway") | trunc 55 | trimSuffix "-" }}
{{- $section := dict
  "platform" (dict "clientSecret" "${env:MCP_GATEWAY_PLATFORM_SECRET}" "webhookSecret" "${env:MCP_GATEWAY_WEBHOOK_SECRET}")
  "database" (dict "url" "${env:MCP_GATEWAY_DATABASE_URL}" "ownerUrl" "${env:MCP_GATEWAY_DATABASE_OWNER_URL}")
  "valkey" (dict "url" "${env:MCP_GATEWAY_VALKEY_URL}")
  "audit" (dict "erasureJournal" (dict "url" "${env:MCP_GATEWAY_JOURNAL_URL}" "ownerUrl" "${env:MCP_GATEWAY_JOURNAL_OWNER_URL}"))
  "keyManagement" (dict "type" "file" "active" "k1" "keys" (dict "k1" "/var/run/secrets/fundus-mcp-gateway/master-keys/master-key-k1"))
  "wayOut" (dict "url" (printf "%s://%s-way-out:3001" $scheme $wayOut))
}}
{{- if .Values.tls.enabled }}
{{- $_ := set $section "http" (dict "tls" (include "service-mcp-gateway.tlsFiles" . | fromJson)) }}
{{- $_ := set $section.platform "internalUrl" (printf "https://%s:3000" (include "service-mcp-gateway.platformDeployable" (dict "root" . "name" "service-platform"))) }}
{{- end }}
{{- if .Values.metrics.enabled }}
{{- $_ := set $section "telemetry" (dict "prometheus" (dict "host" "0.0.0.0" "port" (int .Values.metrics.port))) }}
{{- end }}
{{- toYaml (mergeOverwrite $section (tpl (toYaml (deepCopy .Values.config)) . | fromYaml)) }}
{{- end }}

{{/*
Fails unless `.value` is a secret reference, `${env:NAME}` or
`${file:/path}`: secrets never go into the ConfigMap.
*/}}
{{- define "service-mcp-gateway.assertReference" -}}
{{- if not (regexMatch "^\\$\\{(env:[A-Za-z_][A-Za-z0-9_]*|file:/[^}]+)\\}$" (toString .value)) }}
{{- fail (printf "%s must be a reference such as ${env:NAME} or ${file:/path}, never the secret itself (README: Secrets)" .path) }}
{{- end }}
{{- end }}

{{/* Names of the variables `${env:NAME}` the section references. */}}
{{- define "service-mcp-gateway.referencedEnv" -}}
{{- $names := list }}
{{- range regexFindAll "\\$\\{env:[A-Za-z_][A-Za-z0-9_]*\\}" (include "service-mcp-gateway.section" .) -1 | uniq }}
{{- $names = append $names (trimSuffix "}" (trimPrefix "${env:" .)) }}
{{- end }}
{{- toJson $names }}
{{- end }}

{{/*
The keys of the gateway's Secret mounted as master key files below
/var/run/secrets/fundus-mcp-gateway/master-keys/, as JSON: each file the
section's keyManagement (type file) names there, by its file name.
*/}}
{{- define "service-mcp-gateway.masterKeyItems" -}}
{{- $keyManagement := (include "service-mcp-gateway.section" . | fromYaml).keyManagement | default dict }}
{{- $items := list }}
{{- if eq (dig "type" "" $keyManagement) "file" }}
{{- range $path := values (dig "keys" dict $keyManagement) | sortAlpha }}
{{- if hasPrefix "/var/run/secrets/fundus-mcp-gateway/master-keys/" $path }}
{{- $items = append $items (base $path) }}
{{- end }}
{{- end }}
{{- end }}
{{- toJson $items }}
{{- end }}

{{/* Names of the environment variables the gateway container gets from this chart. */}}
{{- define "service-mcp-gateway.envNames" -}}
{{- $names := list "PORT" "FUNDUS_CONFIG" "MCP_GATEWAY_PLATFORM_SECRET" "MCP_GATEWAY_WEBHOOK_SECRET" "MCP_GATEWAY_DATABASE_URL" "MCP_GATEWAY_DATABASE_OWNER_URL" "MCP_GATEWAY_VALKEY_URL" "MCP_GATEWAY_JOURNAL_URL" "MCP_GATEWAY_JOURNAL_OWNER_URL" }}
{{- range .Values.extraEnv }}
{{- $names = append $names .name }}
{{- end }}
{{- toJson $names }}
{{- end }}

{{/*
Checks the section against this chart: its secrets are references to
variables the Deployment sets, it has the tenant's base URL, it agrees with
`tls` on mutual TLS (the mounted files, the platform's internal address),
and it opens the Prometheus endpoint this chart exposes. The umbrella chart
fundus-mcp-gateway checks what needs the platform's values (README of
fundus-mcp-gateway: Install).
*/}}
{{- define "service-mcp-gateway.validate" -}}
{{- $section := include "service-mcp-gateway.section" . | fromYaml }}
{{- $secrets := dict
  "platform.clientSecret" (dig "platform" "clientSecret" "" $section)
  "platform.webhookSecret" (dig "platform" "webhookSecret" "" $section)
  "database.url" (dig "database" "url" "" $section)
  "database.ownerUrl" (dig "database" "ownerUrl" "" $section)
  "valkey.url" (dig "valkey" "url" "" $section)
  "audit.erasureJournal.url" (dig "audit" "erasureJournal" "url" "" $section)
  "audit.erasureJournal.ownerUrl" (dig "audit" "erasureJournal" "ownerUrl" "" $section)
}}
{{- if dig "audit" "pseudonymKeys" nil $section }}
{{- fail "config.audit.pseudonymKeys is gone: the gateway generates each tenant's pseudonym key and stores it under the tenant's data key" }}
{{- end }}
{{- range $header, $value := dig "telemetry" "otlp" "headers" dict $section }}
{{- $_ := set $secrets (printf "telemetry.otlp.headers.%s" $header) $value }}
{{- end }}
{{- range $path := keys $secrets | sortAlpha }}
{{- include "service-mcp-gateway.assertReference" (dict "path" (printf "config.%s" $path) "value" (get $secrets $path)) }}
{{- end }}
{{- if not .Values.extraEnvFrom }}
{{- $names := include "service-mcp-gateway.envNames" . | fromJsonArray }}
{{- range $name := include "service-mcp-gateway.referencedEnv" . | fromJsonArray }}
{{- if not (has $name $names) }}
{{- fail (printf "config references ${env:%s}, which the gateway's Deployment does not set; add it to extraEnv" $name) }}
{{- end }}
{{- end }}
{{- end }}
{{- if not (dig "platform" "baseUrl" "" $section) }}
{{- fail "config.platform.baseUrl is required: the tenant's address, <publicScheme>://<setup.address> (README: Configuration)" }}
{{- end }}
{{- if ne .Values.tls.enabled .Values.global.fundus.mtls.enabled }}
{{- fail (printf "tls.enabled must be %v like global.fundus.mtls.enabled: the platform and its gateway reach the products over mutual TLS exactly when the platform has it" .Values.global.fundus.mtls.enabled) }}
{{- end }}
{{- $sectionTls := dig "http" "tls" dict $section }}
{{- $internalUrl := dig "platform" "internalUrl" "" $section }}
{{- if .Values.tls.enabled }}
{{- range $key, $file := include "service-mcp-gateway.tlsFiles" . | fromJson }}
{{- if ne (toString (get $sectionTls $key)) $file }}
{{- fail (printf "config.http.tls.%s must be %s, where tls.enabled mounts the gateway's certificate" $key $file) }}
{{- end }}
{{- end }}
{{- else if or $sectionTls $internalUrl }}
{{- fail "config.http.tls and config.platform.internalUrl need tls.enabled, which mounts the gateway's certificate" }}
{{- end }}
{{- if .Values.metrics.enabled }}
{{- $prometheus := dig "telemetry" "prometheus" dict $section }}
{{- if or (ne (toString (dig "port" "" $prometheus)) (toString .Values.metrics.port)) (ne (dig "host" "" $prometheus) "0.0.0.0") }}
{{- fail (printf "config.telemetry.prometheus must be { host: 0.0.0.0, port: %v } while metrics.enabled" .Values.metrics.port) }}
{{- end }}
{{- end }}
{{- end }}

{{/* Labels of the pods of service-platform, which calls the gateway. */}}
{{- define "service-mcp-gateway.platformPodLabels" -}}
{{- if .Values.networkPolicy.platformPodLabels }}
{{- toYaml .Values.networkPolicy.platformPodLabels }}
{{- else -}}
app.kubernetes.io/name: service-platform
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/component: platform
{{- end }}
{{- end }}

{{/* Labels of the pods of service-gateway, which forwards every request of a client to the gateway. */}}
{{- define "service-mcp-gateway.gatewayPodLabels" -}}
{{- if .Values.networkPolicy.gatewayPodLabels }}
{{- toYaml .Values.networkPolicy.gatewayPodLabels }}
{{- else -}}
app.kubernetes.io/name: service-gateway
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/component: gateway
{{- end }}
{{- end }}
