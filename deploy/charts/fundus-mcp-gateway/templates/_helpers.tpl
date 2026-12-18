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

{{/* Secret with the gateway's certificate of the internal authority: the operator's or cert-manager's. */}}
{{- define "fundus-mcp-gateway.tlsSecretName" -}}
{{- .Values.tls.existingSecret | default (include "fundus-mcp-gateway.suffixed" (dict "root" . "suffix" "tls")) }}
{{- end }}

{{/* Where the gateway's certificate is mounted; the section's `http.tls` names its files. */}}
{{- define "fundus-mcp-gateway.tlsFiles" -}}
{{- toJson (dict "certificateFile" "/etc/fundus-tls/tls.crt" "privateKeyFile" "/etc/fundus-tls/tls.key" "authorityFile" "/etc/fundus-tls/ca.crt") }}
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
The values of a deployable's chart inside fundus-platform (`.name`:
`service-platform`, `service-gateway` or `app-platform`); `.root` is this
chart's context.
*/}}
{{- define "fundus-mcp-gateway.deployableValues" -}}
{{- $platform := include "fundus-mcp-gateway.platformValues" .root | fromJson }}
{{- toJson (get $platform .name | default dict) }}
{{- end }}

{{/*
Name of a deployable's resources, as its chart derives it:
`<release>-<name>` (`.name` and `.root` as above).
*/}}
{{- define "fundus-mcp-gateway.deployableName" -}}
{{- $values := include "fundus-mcp-gateway.deployableValues" . | fromJson }}
{{- $name := default .name $values.nameOverride }}
{{- if $values.fullnameOverride }}
{{- $values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else if contains $name .root.Release.Name }}
{{- .root.Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .root.Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}

{{/*
Name of the resources of the chart module-mcp-gateway, as its helpers
derive it: `<release>-module-mcp-gateway`.
*/}}
{{- define "fundus-mcp-gateway.moduleName" -}}
{{- $values := get .Values "module-mcp-gateway" | default dict }}
{{- $name := default "module-mcp-gateway" $values.nameOverride }}
{{- if $values.fullnameOverride }}
{{- $values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else if contains $name .Release.Name }}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}

{{/*
`global.fundus` as the platform's charts read it, with their defaults and
its names rendered: `secretName`, `clusterNetworks`, `mtls.enabled`,
`mtls.issuerRef`.
*/}}
{{- define "fundus-mcp-gateway.globalFundus" -}}
{{- $defaults := dict
  "secretName" "{{ .Release.Name }}-fundus-platform-secrets"
  "clusterNetworks" list
  "mtls" (dict "enabled" true "issuerRef" (dict "kind" "Issuer" "name" "{{ .Release.Name }}-fundus-platform-internal"))
}}
{{- $global := mergeOverwrite $defaults (deepCopy (dig "global" "fundus" dict .Values.AsMap)) }}
{{- $_ := set $global "secretName" (tpl $global.secretName .) }}
{{- $_ := set $global.mtls "issuerRef" (merge (dict "name" (tpl $global.mtls.issuerRef.name .)) $global.mtls.issuerRef) }}
{{- toJson $global }}
{{- end }}

{{/*
ConfigMap with fundus.config.yaml, rendered by fundus-platform from the
release name only: `<release>-fundus-config`.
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

{{/* Labels of the pods of service-platform, which calls the gateway. */}}
{{- define "fundus-mcp-gateway.platformPodLabels" -}}
{{- if .Values.networkPolicy.platformPodLabels }}
{{- toYaml .Values.networkPolicy.platformPodLabels }}
{{- else }}
{{- $values := include "fundus-mcp-gateway.deployableValues" (dict "root" . "name" "service-platform") | fromJson -}}
app.kubernetes.io/name: {{ default "service-platform" $values.nameOverride | trunc 63 | trimSuffix "-" }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/component: platform
{{- end }}
{{- end }}

{{/* Labels of the pods of service-gateway, which forwards every request of a client to the gateway. */}}
{{- define "fundus-mcp-gateway.gatewayPodLabels" -}}
{{- if .Values.networkPolicy.gatewayPodLabels }}
{{- toYaml .Values.networkPolicy.gatewayPodLabels }}
{{- else }}
{{- $values := include "fundus-mcp-gateway.deployableValues" (dict "root" . "name" "service-gateway") | fromJson -}}
app.kubernetes.io/name: {{ default "service-gateway" $values.nameOverride | trunc 63 | trimSuffix "-" }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/component: gateway
{{- end }}
{{- end }}

{{/*
Whether the gateway's database is the platform's bundled PostgreSQL, with
the platform's generated Secret (its superuser creates the gateway's roles).
*/}}
{{- define "fundus-mcp-gateway.bundledDatabase" -}}
{{- $platform := include "fundus-mcp-gateway.platformValues" . | fromJson }}
{{- if and .Values.secrets.generate (dig "enabled" false $platform) (dig "postgresql" "enabled" false $platform) (dig "secrets" "generate" false $platform) }}true{{- end }}
{{- end }}

{{/*
Fails unless `.value` is a secret reference, `${env:NAME}` or
`${file:/path}`: secrets never go into the ConfigMap.
*/}}
{{- define "fundus-mcp-gateway.assertReference" -}}
{{- if not (regexMatch "^\\$\\{(env:[A-Za-z_][A-Za-z0-9_]*|file:/[^}]+)\\}$" (toString .value)) }}
{{- fail (printf "%s must be a reference such as ${env:NAME} or ${file:/path}, never the secret itself (README: Secrets)" .path) }}
{{- end }}
{{- end }}

{{/*
Names of the variables `${env:NAME}` the gateway's section references, or
null when this chart cannot see the section (fundus-platform off here).
*/}}
{{- define "fundus-mcp-gateway.referencedEnv" -}}
{{- $platform := include "fundus-mcp-gateway.platformValues" . | fromJson }}
{{- if dig "enabled" false $platform }}
{{- $names := list }}
{{- range regexFindAll "\\$\\{env:[A-Za-z_][A-Za-z0-9_]*\\}" (toYaml (dig "service-platform" "config" "sections" "products" "mcp-gateway" dict $platform)) -1 | uniq }}
{{- $names = append $names (trimSuffix "}" (trimPrefix "${env:" .)) }}
{{- end }}
{{- toJson $names }}
{{- else }}
{{- toJson nil }}
{{- end }}
{{- end }}

{{/*
The keys of the gateway's Secret mounted as master key files below
/var/run/secrets/fundus-mcp-gateway/master-keys/, as JSON: each file the
section's keyManagement (type file) names there, by its file name. Where
the chart cannot see the section (fundus-platform not enabled here),
`master-key-k1`.
*/}}
{{- define "fundus-mcp-gateway.masterKeyItems" -}}
{{- $platform := include "fundus-mcp-gateway.platformValues" . | fromJson }}
{{- if dig "enabled" false $platform }}
{{- $keyManagement := dig "service-platform" "config" "sections" "products" "mcp-gateway" "keyManagement" dict $platform }}
{{- $items := list }}
{{- if eq (dig "type" "" $keyManagement) "file" }}
{{- range $path := values (dig "keys" dict $keyManagement) | sortAlpha }}
{{- if hasPrefix "/var/run/secrets/fundus-mcp-gateway/master-keys/" $path }}
{{- $items = append $items (base $path) }}
{{- end }}
{{- end }}
{{- end }}
{{- toJson $items }}
{{- else }}
{{- toJson (list "master-key-k1") }}
{{- end }}
{{- end }}

{{/* Names of the environment variables the gateway container gets from this chart. */}}
{{- define "fundus-mcp-gateway.envNames" -}}
{{- $names := list "PORT" "FUNDUS_CONFIG" "MCP_GATEWAY_PLATFORM_SECRET" "MCP_GATEWAY_WEBHOOK_SECRET" "MCP_GATEWAY_DATABASE_URL" "MCP_GATEWAY_DATABASE_OWNER_URL" "MCP_GATEWAY_VALKEY_URL" "MCP_GATEWAY_JOURNAL_URL" "MCP_GATEWAY_JOURNAL_OWNER_URL" }}
{{- range .Values.extraEnv }}
{{- $names = append $names .name }}
{{- end }}
{{- toJson $names }}
{{- end }}

{{/*
Checks the gateway's section `products.mcp-gateway` of fundus.config.yaml
against this chart, where the chart can see it (fundus-platform enabled
here): it exists, its secrets are references to variables the Deployment
sets, its base URL is the tenant's address of the platform's `setup`, it
agrees with `tls` on mutual TLS (the mounted files, the platform's internal
address), it opens the Prometheus endpoint this chart exposes, and it
protects the installation's own services from upstream requests. The
registration of the product and of the internal subscriber is checked too:
both name this chart's Service, and generated secrets are the ones it reads.
*/}}
{{- define "fundus-mcp-gateway.validate" -}}
{{- $platform := include "fundus-mcp-gateway.platformValues" . | fromJson }}
{{- if dig "enabled" false $platform }}
{{- $sp := include "fundus-mcp-gateway.deployableValues" (dict "root" . "name" "service-platform") | fromJson }}
{{- $global := include "fundus-mcp-gateway.globalFundus" . | fromJson }}
{{- $prefix := "fundus-platform.service-platform" }}
{{- $section := dig "config" "sections" "products" "mcp-gateway" dict $sp }}
{{- if not $section }}
{{- fail (printf "%s.config.sections.products.mcp-gateway is required: the gateway's section of fundus.config.yaml (README: Configuration)" $prefix) }}
{{- end }}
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
{{- fail "products.mcp-gateway.audit.pseudonymKeys is gone: the gateway generates each tenant's pseudonym key and stores it under the tenant's data key" }}
{{- end }}
{{- range $header, $value := dig "telemetry" "otlp" "headers" dict $section }}
{{- $_ := set $secrets (printf "telemetry.otlp.headers.%s" $header) $value }}
{{- end }}
{{- range $path := keys $secrets | sortAlpha }}
{{- include "fundus-mcp-gateway.assertReference" (dict "path" (printf "%s.config.sections.products.mcp-gateway.%s" $prefix $path) "value" (get $secrets $path)) }}
{{- end }}
{{- if not .Values.extraEnvFrom }}
{{- $names := include "fundus-mcp-gateway.envNames" . | fromJsonArray }}
{{- range $name := include "fundus-mcp-gateway.referencedEnv" . | fromJsonArray }}
{{- if not (has $name $names) }}
{{- fail (printf "products.mcp-gateway references ${env:%s}, which the gateway's Deployment does not set; add it to extraEnv" $name) }}
{{- end }}
{{- end }}
{{- end }}
{{- $baseUrl := dig "platform" "baseUrl" "" $section }}
{{- $scheme := dig "config" "platform" "publicScheme" "https" $sp }}
{{- with dig "config" "platform" "setup" "address" "" $sp }}
{{- if ne $baseUrl (printf "%s://%s" $scheme .) }}
{{- fail (printf "products.mcp-gateway.platform.baseUrl must be %s://%s, the tenant's address of %s.config.platform.setup (with its publicScheme)" $scheme . $prefix) }}
{{- end }}
{{- end }}
{{- with dig "config" "platform" "baseDomain" "" $sp }}
{{- if not (or (eq (urlParse $baseUrl).hostname .) (hasSuffix (printf ".%s" .) (urlParse $baseUrl).hostname)) }}
{{- fail (printf "products.mcp-gateway.platform.baseUrl must be on the platform's baseDomain (%s.config.platform.baseDomain), whose tenants issue the JWTs" $prefix) }}
{{- end }}
{{- end }}
{{- $tlsFiles := include "fundus-mcp-gateway.tlsFiles" . | fromJson }}
{{- $sectionTls := dig "http" "tls" dict $section }}
{{- $internalUrl := dig "platform" "internalUrl" "" $section }}
{{- if ne .Values.tls.enabled $global.mtls.enabled }}
{{- fail (printf "tls.enabled must be %v like global.fundus.mtls.enabled: the platform and its gateway reach the products over mutual TLS exactly when the platform has it" $global.mtls.enabled) }}
{{- end }}
{{- if .Values.tls.enabled }}
{{- range $key, $file := $tlsFiles }}
{{- if ne (toString (get $sectionTls $key)) $file }}
{{- fail (printf "products.mcp-gateway.http.tls.%s must be %s, where tls.enabled mounts the gateway's certificate" $key $file) }}
{{- end }}
{{- end }}
{{- if not $internalUrl }}
{{- fail "products.mcp-gateway.platform.internalUrl is required while tls.enabled: the platform's internal address" }}
{{- end }}
{{- else if or $sectionTls $internalUrl }}
{{- fail "products.mcp-gateway.http.tls and platform.internalUrl need tls.enabled, which mounts the gateway's certificate" }}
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
{{- $platformService := include "fundus-mcp-gateway.deployableName" (dict "root" . "name" "service-platform") }}
{{- if .Values.tls.enabled }}
{{- $expected := printf "https://%s:%v" $platformService (dig "service" "port" 3000 $sp) }}
{{- if ne $internalUrl $expected }}
{{- fail (printf "products.mcp-gateway.platform.internalUrl must be %s, the platform's internal address, while tls.enabled" $expected) }}
{{- end }}
{{- end }}
{{- $gatewayService := include "fundus-mcp-gateway.deployableName" (dict "root" . "name" "service-gateway") }}
{{- $platformMetrics := ternary (printf "%s-metrics" $platformService) (printf "%s-%s-metrics" ($platformService | trunc 48 | trimSuffix "-") (sha256sum $platformService | trunc 6)) (le (len $platformService) 55) }}
{{- /* Every Service of the release, rendered (required) or not (must not be listed: the gateway's address guard waits until every protected host resolves). */}}
{{- $services := dict
  (include "fundus-mcp-gateway.fullname" .) true
  (include "fundus-mcp-gateway.suffixed" (dict "root" . "suffix" "replicas")) true
  (include "fundus-mcp-gateway.suffixed" (dict "root" . "suffix" "platform-replicas")) true
  $platformService true
  $platformMetrics (dig "metrics" "enabled" true $sp)
  $gatewayService true
  (printf "%s-way-out" ($gatewayService | trunc 55 | trimSuffix "-")) true
  (include "fundus-mcp-gateway.deployableName" (dict "root" . "name" "app-platform")) true
  (include "fundus-mcp-gateway.moduleName" .) true
  (include "fundus-mcp-gateway.suffixed" (dict "root" . "suffix" "metrics")) .Values.metrics.enabled
  (include "fundus-mcp-gateway.suffixed" (dict "root" . "suffix" "valkey")) .Values.valkey.enabled
}}
{{- range $service := list "postgresql" "spicedb" "valkey" "mailpit" }}
{{- $_ := set $services (include "fundus-mcp-gateway.platformName" (dict "root" $ "suffix" $service "max" (ternary 52 63 (eq $service "postgresql")))) (dig $service "enabled" false $platform) }}
{{- end }}
{{- $missing := list }}
{{- $stale := list }}
{{- range $name := keys $services | sortAlpha }}
{{- if and (get $services $name) (not (has $name $protected)) }}
{{- $missing = append $missing $name }}
{{- else if and (not (get $services $name)) (has $name $protected) }}
{{- $stale = append $stale $name }}
{{- end }}
{{- end }}
{{- /* An external SpiceDB. */}}
{{- with dig "config" "platform" "spiceDb" "url" "" $sp }}
{{- $host := (urlParse (tpl . $)).hostname }}
{{- if and (not (has $host $protected)) (not (hasKey $services $host)) }}
{{- $missing = append $missing $host }}
{{- end }}
{{- end }}
{{- if $missing }}
{{- fail (printf "products.mcp-gateway.upstream.protectedHosts must name the installation's own services, so upstream requests never reach them; missing: %s" (join ", " $missing)) }}
{{- end }}
{{- if $stale }}
{{- fail (printf "products.mcp-gateway.upstream.protectedHosts names Services this release does not have, which never resolve and keep the gateway from calling upstream servers: %s" (join ", " $stale)) }}
{{- end }}
{{- $product := dig "products" "mcp-gateway" dict $sp }}
{{- if not $product }}
{{- fail (printf "%s.products.mcp-gateway is required: the registration of the gateway with the platform (README: Install)" $prefix) }}
{{- end }}
{{- $fullname := include "fundus-mcp-gateway.fullname" . }}
{{- $originScheme := ternary "https" "http" .Values.tls.enabled }}
{{- $origins := list }}
{{- range $host := list $fullname (printf "%s.%s" $fullname $.Release.Namespace) (printf "%s.%s.svc" $fullname $.Release.Namespace) (printf "%s.%s.svc.cluster.local" $fullname $.Release.Namespace) }}
{{- $origins = append $origins (printf "%s://%s:%v" $originScheme $host $.Values.service.port) }}
{{- end }}
{{- if not (has (toString $product.origin) $origins) }}
{{- fail (printf "%s.products.mcp-gateway.origin must be this chart's Service, one of %s (values are not templated: set it for your release name)" $prefix (join ", " $origins)) }}
{{- end }}
{{- $moduleName := include "fundus-mcp-gateway.moduleName" . }}
{{- $moduleValues := get .Values "module-mcp-gateway" | default dict }}
{{- $moduleScheme := ternary "https" "http" $global.mtls.enabled }}
{{- $modules := list }}
{{- range $host := list $moduleName (printf "%s.%s" $moduleName $.Release.Namespace) (printf "%s.%s.svc" $moduleName $.Release.Namespace) (printf "%s.%s.svc.cluster.local" $moduleName $.Release.Namespace) }}
{{- $modules = append $modules (printf "%s://%s:%v" $moduleScheme $host (dig "service" "port" 8080 $moduleValues)) }}
{{- end }}
{{- if not (has (toString (dig "module" "url" "" $product)) $modules) }}
{{- fail (printf "%s.products.mcp-gateway.module.url must be the Service of the chart module-mcp-gateway, one of %s (values are not templated: set it for your release name)" $prefix (join ", " $modules)) }}
{{- end }}
{{- $subscriber := dig "internalSubscribers" "mcp-gateway" dict $sp }}
{{- if not $subscriber }}
{{- fail (printf "%s.internalSubscribers.mcp-gateway is required: the platform events the gateway handles (README: Install)" $prefix) }}
{{- end }}
{{- if ne (toString $subscriber.url) (printf "%s/api/mcp-gateway/v1/webhooks/platform" $product.origin) }}
{{- fail (printf "%s.internalSubscribers.mcp-gateway.url must be %s/api/mcp-gateway/v1/webhooks/platform" $prefix $product.origin) }}
{{- end }}
{{- if .Values.secrets.generate }}
{{- range $entry := list (list "products" $product.secretRef "platform-client-secret") (list "internalSubscribers" $subscriber.secretRef "webhook-secret") }}
{{- $ref := index $entry 1 | default dict }}
{{- if or (ne (toString $ref.name) (include "fundus-mcp-gateway.secretName" $)) (ne (toString $ref.key) (index $entry 2)) }}
{{- fail (printf "%s.%s.mcp-gateway.secretRef must be { name: %s, key: %s }, the generated Secret" $prefix (index $entry 0) (include "fundus-mcp-gateway.secretName" $) (index $entry 2)) }}
{{- end }}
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
psql --no-psqlrc --set ON_ERROR_STOP=1 --set owner_password="$OWNER_PASSWORD" --set app_password="$APP_PASSWORD" \
  --set journal_owner_password="$JOURNAL_OWNER_PASSWORD" --set journal_app_password="$JOURNAL_APP_PASSWORD" <<'SQL'
select format('create role %I login nosuperuser nocreatedb nocreaterole nobypassrls', name)
  from unnest(array['mcp_gateway_owner', 'mcp_gateway_app', 'mcp_gateway_journal_owner', 'mcp_gateway_journal_app']) as name
  where not exists (select from pg_roles where rolname = name) \gexec
alter role mcp_gateway_owner with login nosuperuser nocreatedb nocreaterole nobypassrls password :'owner_password';
alter role mcp_gateway_app with login nosuperuser nocreatedb nocreaterole nobypassrls password :'app_password';
grant connect on database fundus to mcp_gateway_owner, mcp_gateway_app;
grant create on database fundus to mcp_gateway_owner;
-- The erasure journal of the audit log, a database of its own.
alter role mcp_gateway_journal_owner with login nosuperuser nocreatedb nocreaterole nobypassrls password :'journal_owner_password';
alter role mcp_gateway_journal_app with login nosuperuser nocreatedb nocreaterole nobypassrls password :'journal_app_password';
select 'create database mcp_gateway_journal'
  where not exists (select from pg_database where datname = 'mcp_gateway_journal') \gexec
revoke connect, temporary on database mcp_gateway_journal from public;
grant connect on database mcp_gateway_journal to mcp_gateway_journal_owner, mcp_gateway_journal_app;
grant create on database mcp_gateway_journal to mcp_gateway_journal_owner;
\connect mcp_gateway_journal
revoke create on schema public from public;
SQL
{{- end }}

{{/*
The pod template of the database Job, dedented; `.root` is the chart
context. The Job is named after its hash (database-job.yaml).
*/}}
{{- define "fundus-mcp-gateway.databaseJobTemplate" -}}
metadata:
  labels:
    # Admitted by the bundled PostgreSQL (fundus-platform's
    # postgresql.clientPodLabels selects name and instance).
    {{- include "fundus-mcp-gateway.componentSelectorLabels" .ctx | nindent 4 }}
spec:
  restartPolicy: OnFailure
  automountServiceAccountToken: false
  securityContext:
    {{- toYaml .root.Values.podSecurityContext | nindent 4 }}
  containers:
    - name: roles
      image: {{ .image }}
      imagePullPolicy: IfNotPresent
      command: ["sh", "-c", {{ .script | quote }}]
      env:
        - name: PGHOST
          value: {{ .postgres | quote }}
        - name: PGDATABASE
          value: fundus
        - name: PGUSER
          value: postgres
        - name: PGPASSWORD
          valueFrom:
            secretKeyRef: { name: {{ .platformSecret | quote }}, key: postgres-password }
        - name: OWNER_PASSWORD
          valueFrom:
            secretKeyRef: { name: {{ .secret | quote }}, key: database-owner-password }
        - name: APP_PASSWORD
          valueFrom:
            secretKeyRef: { name: {{ .secret | quote }}, key: database-app-password }
        - name: JOURNAL_OWNER_PASSWORD
          valueFrom:
            secretKeyRef: { name: {{ .secret | quote }}, key: journal-owner-password }
        - name: JOURNAL_APP_PASSWORD
          valueFrom:
            secretKeyRef: { name: {{ .secret | quote }}, key: journal-app-password }
      securityContext:
        {{- toYaml .root.Values.securityContext | nindent 8 }}
{{- end }}
