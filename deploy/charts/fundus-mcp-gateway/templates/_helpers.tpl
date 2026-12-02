{{/* Chart name, `fundus-mcp-gateway` unless overridden. */}}
{{- define "fundus-mcp-gateway.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/* Name of the gateway's resources: `<release>-fundus-mcp-gateway`. */}}
{{- define "fundus-mcp-gateway.fullname" -}}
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
{{- define "fundus-mcp-gateway.suffixed" -}}
{{- $fullname := include "fundus-mcp-gateway.fullname" .root }}
{{- if le (add (len $fullname) (len .suffix) 1) 63 }}
{{- printf "%s-%s" $fullname .suffix }}
{{- else }}
{{- $base := $fullname | trunc (int (sub 63 (add (len .suffix) 8))) | trimSuffix "-" }}
{{- printf "%s-%s-%s" $base (sha256sum $fullname | trunc 6) .suffix }}
{{- end }}
{{- end }}

{{- define "fundus-mcp-gateway.labels" -}}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{ include "fundus-mcp-gateway.selectorLabels" . }}
app.kubernetes.io/version: {{ .Values.image.tag | default .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/part-of: fundus
{{- end }}

{{- define "fundus-mcp-gateway.selectorLabels" -}}
app.kubernetes.io/name: {{ include "fundus-mcp-gateway.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/component: gateway
{{- end }}

{{/* Labels of a further component of the chart; `.root` is the chart context. */}}
{{- define "fundus-mcp-gateway.componentLabels" -}}
helm.sh/chart: {{ printf "%s-%s" .root.Chart.Name .root.Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{ include "fundus-mcp-gateway.componentSelectorLabels" . }}
app.kubernetes.io/managed-by: {{ .root.Release.Service }}
app.kubernetes.io/part-of: fundus
{{- end }}

{{- define "fundus-mcp-gateway.componentSelectorLabels" -}}
app.kubernetes.io/name: {{ include "fundus-mcp-gateway.name" .root }}
app.kubernetes.io/instance: {{ .root.Release.Name }}
app.kubernetes.io/component: {{ .component }}
{{- end }}

{{- define "fundus-mcp-gateway.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}
{{- default (include "fundus-mcp-gateway.fullname" .) .Values.serviceAccount.name }}
{{- else }}
{{- default "default" .Values.serviceAccount.name }}
{{- end }}
{{- end }}

{{- define "fundus-mcp-gateway.image" -}}
{{- if .Values.image.digest }}
{{- printf "%s@%s" .Values.image.repository .Values.image.digest }}
{{- else }}
{{- printf "%s:%s" .Values.image.repository (.Values.image.tag | default .Chart.AppVersion) }}
{{- end }}
{{- end }}

{{/* Secret with the gateway's secrets: the operator's or the generated one. */}}
{{- define "fundus-mcp-gateway.secretName" -}}
{{- if .Values.secrets.generate }}
{{- include "fundus-mcp-gateway.suffixed" (dict "root" . "suffix" "secrets") }}
{{- else }}
{{- required "secrets.existingSecret is required (or secrets.generate for evaluation, README: Secrets)" .Values.secrets.existingSecret }}
{{- end }}
{{- end }}

{{/*
The values of the fundus-platform dependency, as its templates see them
(empty when it is turned off in this chart).
*/}}
{{- define "fundus-mcp-gateway.platformValues" -}}
{{- toJson (get .Values "fundus-platform" | default dict) }}
{{- end }}

{{/*
ConfigMap with fundus.config.yaml, rendered by fundus-platform from the
release name only: `<release>-fundus-config` (fundus-platform ADR 0019 §2).
*/}}
{{- define "fundus-mcp-gateway.configMapName" -}}
{{- if gt (len .Release.Name) 49 }}
{{- fail "The release name may have at most 49 characters, so that the ConfigMap <release>-fundus-config keeps its name" }}
{{- end }}
{{- printf "%s-fundus-config" .Release.Name }}
{{- end }}

{{/*
Names of the fundus-platform dependency's resources, as its own helpers
derive them: `.root` is this chart's context, `.suffix` is optional and
`.max` (63 unless given) its length limit.
*/}}
{{- define "fundus-mcp-gateway.platformName" -}}
{{- $platform := include "fundus-mcp-gateway.platformValues" .root | fromJson }}
{{- $name := default "fundus-platform" $platform.nameOverride }}
{{- $fullname := "" }}
{{- if $platform.fullnameOverride }}
{{- $fullname = $platform.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else if contains $name .root.Release.Name }}
{{- $fullname = .root.Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $fullname = printf "%s-%s" .root.Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- if not .suffix }}
{{- $fullname }}
{{- else }}
{{- $max := int (.max | default 63) }}
{{- if le (add (len $fullname) (len .suffix) 1) $max }}
{{- printf "%s-%s" $fullname .suffix }}
{{- else }}
{{- $base := $fullname | trunc (int (sub $max (add (len .suffix) 8))) | trimSuffix "-" }}
{{- printf "%s-%s-%s" $base (sha256sum $fullname | trunc 6) .suffix }}
{{- end }}
{{- end }}
{{- end }}

{{/* Labels of the platform's pods (the only clients of the gateway). */}}
{{- define "fundus-mcp-gateway.platformPodLabels" -}}
{{- if .Values.networkPolicy.platformPodLabels }}
{{- toYaml .Values.networkPolicy.platformPodLabels }}
{{- else }}
{{- $platform := include "fundus-mcp-gateway.platformValues" . | fromJson }}
app.kubernetes.io/name: {{ default "fundus-platform" $platform.nameOverride | trunc 63 | trimSuffix "-" }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/component: platform
{{- end }}
{{- end }}

{{/* Whether the gateway's database is the platform's bundled PostgreSQL. */}}
{{- define "fundus-mcp-gateway.bundledDatabase" -}}
{{- $platform := include "fundus-mcp-gateway.platformValues" . | fromJson }}
{{- if and .Values.secrets.generate (dig "enabled" false $platform) (dig "postgresql" "enabled" false $platform) }}true{{- end }}
{{- end }}

{{/*
Fails unless `.value` is a secret reference, `${env:NAME}` or
`${file:/path}`: secrets never go into the ConfigMap (ADR G-0011 §3.3).
*/}}
{{- define "fundus-mcp-gateway.assertReference" -}}
{{- if not (regexMatch "^\\$\\{(env:[A-Za-z_][A-Za-z0-9_]*|file:/[^}]+)\\}$" (toString .value)) }}
{{- fail (printf "%s must be a reference such as ${env:NAME} or ${file:/path}, never the secret itself (README: Secrets)" .path) }}
{{- end }}
{{- end }}

{{/* Names of the environment variables the gateway container gets from this chart. */}}
{{- define "fundus-mcp-gateway.envNames" -}}
{{- $names := list "PORT" "FUNDUS_CONFIG" "MCP_GATEWAY_PLATFORM_SECRET" "MCP_GATEWAY_DATABASE_URL" "MCP_GATEWAY_DATABASE_OWNER_URL" "MCP_GATEWAY_VALKEY_URL" }}
{{- range .Values.extraEnv }}
{{- $names = append $names .name }}
{{- end }}
{{- toJson $names }}
{{- end }}

{{/*
Checks the gateway's section `products.mcp-gateway` of fundus.config.yaml
against this chart, where the chart can see it (fundus-platform enabled
here): it exists, its secrets are references to variables the Deployment
sets, it agrees with the platform on tenancy and base URL, it opens the
Prometheus endpoint this chart exposes, and it protects the installation's
own services from upstream requests. The registration of the product is
checked too: its origin is this chart's Service, and generated secrets are
the ones it reads.
*/}}
{{- define "fundus-mcp-gateway.validate" -}}
{{- $platform := include "fundus-mcp-gateway.platformValues" . | fromJson }}
{{- if dig "enabled" false $platform }}
{{- $section := dig "config" "sections" "products" "mcp-gateway" dict $platform }}
{{- if not $section }}
{{- fail "fundus-platform.config.sections.products.mcp-gateway is required: the gateway's section of fundus.config.yaml (README: Configuration)" }}
{{- end }}
{{- $secrets := dict
  "platform.clientSecret" (dig "platform" "clientSecret" "" $section)
  "database.url" (dig "database" "url" "" $section)
  "database.ownerUrl" (dig "database" "ownerUrl" "" $section)
  "valkey.url" (dig "valkey" "url" "" $section)
}}
{{- range $path := keys $secrets | sortAlpha }}
{{- include "fundus-mcp-gateway.assertReference" (dict "path" (printf "fundus-platform.config.sections.products.mcp-gateway.%s" $path) "value" (get $secrets $path)) }}
{{- end }}
{{- if not .Values.extraEnvFrom }}
{{- $names := include "fundus-mcp-gateway.envNames" . | fromJsonArray }}
{{- range $reference := regexFindAll "\\$\\{env:[A-Za-z_][A-Za-z0-9_]*\\}" (toYaml $section) -1 | uniq }}
{{- $name := trimSuffix "}" (trimPrefix "${env:" $reference) }}
{{- if not (has $name $names) }}
{{- fail (printf "products.mcp-gateway references %s, which the gateway's Deployment does not set; add it to extraEnv" $reference) }}
{{- end }}
{{- end }}
{{- end }}
{{- $mode := dig "config" "platform" "tenancy" "mode" "single" $platform }}
{{- if ne (dig "platform" "tenancy" "single" $section) $mode }}
{{- fail (printf "products.mcp-gateway.platform.tenancy must be %s, the platform's tenancy.mode" $mode) }}
{{- end }}
{{- if and (eq $mode "single") (ne (dig "platform" "baseUrl" "" $section) (dig "config" "platform" "baseUrl" "" $platform)) }}
{{- fail "products.mcp-gateway.platform.baseUrl must be the platform's baseUrl (fundus-platform.config.platform.baseUrl)" }}
{{- end }}
{{- if .Values.metrics.enabled }}
{{- $prometheus := dig "telemetry" "prometheus" dict $section }}
{{- if or (ne (toString (dig "port" "" $prometheus)) (toString .Values.metrics.port)) (ne (dig "host" "" $prometheus) "0.0.0.0") }}
{{- fail (printf "products.mcp-gateway.telemetry.prometheus must be { host: 0.0.0.0, port: %v } while metrics.enabled" .Values.metrics.port) }}
{{- end }}
{{- end }}
{{- /* The checks below depend on the release name, which `helm lint` does not have. */}}
{{- if or .Release.IsInstall .Release.IsUpgrade }}
{{- $protected := dig "upstream" "protectedHosts" list $section }}
{{- $required := list (include "fundus-mcp-gateway.fullname" .) (include "fundus-mcp-gateway.suffixed" (dict "root" . "suffix" "replicas")) (include "fundus-mcp-gateway.platformName" (dict "root" .)) }}
{{- if .Values.metrics.enabled }}
{{- $required = append $required (include "fundus-mcp-gateway.suffixed" (dict "root" . "suffix" "metrics")) }}
{{- end }}
{{- if dig "metrics" "enabled" true $platform }}
{{- $required = append $required (include "fundus-mcp-gateway.platformName" (dict "root" . "suffix" "metrics")) }}
{{- end }}
{{- if .Values.valkey.enabled }}
{{- $required = append $required (include "fundus-mcp-gateway.suffixed" (dict "root" . "suffix" "valkey")) }}
{{- end }}
{{- range $service := list "postgresql" "spicedb" "valkey" "mailpit" }}
{{- if dig $service "enabled" false $platform }}
{{- $required = append $required (include "fundus-mcp-gateway.platformName" (dict "root" $ "suffix" $service "max" (ternary 52 63 (eq $service "postgresql")))) }}
{{- end }}
{{- end }}
{{- $missing := list }}
{{- range $required }}
{{- if not (has . $protected) }}
{{- $missing = append $missing . }}
{{- end }}
{{- end }}
{{- if $missing }}
{{- fail (printf "products.mcp-gateway.upstream.protectedHosts must name the installation's own services, so upstream requests never reach them; missing: %s" (join ", " $missing)) }}
{{- end }}
{{- $product := dig "products" "mcp-gateway" dict $platform }}
{{- if not $product }}
{{- fail "fundus-platform.products.mcp-gateway is required: the registration of the gateway with the platform (README: Install)" }}
{{- end }}
{{- $origin := urlParse (required "fundus-platform.products.mcp-gateway.origin is required" $product.origin) }}
{{- $port := ternary (regexReplaceAll "^.*:" $origin.host "") (ternary "443" "80" (eq $origin.scheme "https")) (contains ":" $origin.host) }}
{{- if or (ne (first (splitList "." $origin.hostname)) (include "fundus-mcp-gateway.fullname" .)) (ne $port (toString .Values.service.port)) }}
{{- fail (printf "fundus-platform.products.mcp-gateway.origin must be this chart's Service, http://%s:%v (values are not templated: set it for your release name)" (include "fundus-mcp-gateway.fullname" .) .Values.service.port) }}
{{- end }}
{{- if .Values.secrets.generate }}
{{- $ref := $product.secretRef | default dict }}
{{- if or (ne (toString $ref.name) (include "fundus-mcp-gateway.secretName" .)) (ne (toString $ref.key) "platform-client-secret") }}
{{- fail (printf "fundus-platform.products.mcp-gateway.secretRef must be { name: %s, key: platform-client-secret }, the generated Secret" (include "fundus-mcp-gateway.secretName" .)) }}
{{- end }}
{{- end }}
{{- if include "fundus-mcp-gateway.bundledDatabase" . }}
{{- $labels := include "fundus-mcp-gateway.selectorLabels" . | fromYaml }}
{{- $clients := dig "postgresql" "clientPodLabels" dict $platform }}
{{- if not $clients }}
{{- fail "fundus-platform.postgresql.clientPodLabels must select the gateway's pods, e.g. { app.kubernetes.io/name: fundus-mcp-gateway, app.kubernetes.io/instance: <release> }" }}
{{- end }}
{{- range $key, $value := $clients }}
{{- if and (ne $key "app.kubernetes.io/name") (ne $key "app.kubernetes.io/instance") }}
{{- fail (printf "fundus-platform.postgresql.clientPodLabels may hold only app.kubernetes.io/name and app.kubernetes.io/instance, which every pod of the gateway that connects carries; not %s" $key) }}
{{- end }}
{{- if ne (toString $value) (get $labels $key) }}
{{- fail (printf "fundus-platform.postgresql.clientPodLabels.%s must be %s, the gateway's" $key (get $labels $key)) }}
{{- end }}
{{- end }}
{{- end }}
{{- end }}
{{- end }}
{{- end }}

{{/*
The SQL of the database Job: creates `mcp_gateway_owner` (may create the
schema `mcp_gateway`, owns its tables, migrates them) and `mcp_gateway_app`
(no BYPASSRLS, owns no table) when missing, and sets both passwords. Waits
for PostgreSQL first.
*/}}
{{- define "fundus-mcp-gateway.databaseScript" -}}
until pg_isready --quiet; do sleep 2; done
psql --no-psqlrc --set ON_ERROR_STOP=1 --set owner_password="$OWNER_PASSWORD" --set app_password="$APP_PASSWORD" <<'SQL'
select format('create role %I login nosuperuser nocreatedb nocreaterole nobypassrls', name)
  from unnest(array['mcp_gateway_owner', 'mcp_gateway_app']) as name
  where not exists (select from pg_roles where rolname = name) \gexec
alter role mcp_gateway_owner with login nosuperuser nocreatedb nocreaterole nobypassrls password :'owner_password';
alter role mcp_gateway_app with login nosuperuser nocreatedb nocreaterole nobypassrls password :'app_password';
grant connect on database fundus to mcp_gateway_owner, mcp_gateway_app;
grant create on database fundus to mcp_gateway_owner;
SQL
{{- end }}
