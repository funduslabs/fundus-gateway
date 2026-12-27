{{/* Chart name, `fundus-gateway` unless overridden. */}}
{{- define "fundus-gateway.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/* Name of the gateway's resources: `<release>-fundus-gateway`. */}}
{{- define "fundus-gateway.fullname" -}}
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
{{- define "fundus-gateway.suffixed" -}}
{{- $fullname := include "fundus-gateway.fullname" .root }}
{{- if le (add (len $fullname) (len .suffix) 1) 63 }}
{{- printf "%s-%s" $fullname .suffix }}
{{- else }}
{{- $base := $fullname | trunc (int (sub 63 (add (len .suffix) 8))) | trimSuffix "-" }}
{{- printf "%s-%s-%s" $base (sha256sum $fullname | trunc 6) .suffix }}
{{- end }}
{{- end }}

{{- define "fundus-gateway.labels" -}}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{ include "fundus-gateway.selectorLabels" . }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/part-of: fundus
{{- end }}

{{- define "fundus-gateway.selectorLabels" -}}
app.kubernetes.io/name: {{ include "fundus-gateway.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/component: setup
{{- end }}

{{/*
The labels every pod of the gateway that connects to PostgreSQL and Valkey
carries (its replicas and the database Job): those fundus-platform's
`postgresql.clientPodLabels` and `valkey.clientPodLabels` must select.
*/}}
{{- define "fundus-gateway.clientPodLabels" -}}
app.kubernetes.io/name: {{ dig "nameOverride" "" (get .Values "service-gateway" | default dict) | default "service-gateway" }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/* Labels of a further component of the chart; `.root` is the chart context. */}}
{{- define "fundus-gateway.componentLabels" -}}
helm.sh/chart: {{ printf "%s-%s" .root.Chart.Name .root.Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{ include "fundus-gateway.componentSelectorLabels" . }}
app.kubernetes.io/managed-by: {{ .root.Release.Service }}
app.kubernetes.io/part-of: fundus
{{- end }}

{{- define "fundus-gateway.componentSelectorLabels" -}}
app.kubernetes.io/name: {{ include "fundus-gateway.name" .root }}
app.kubernetes.io/instance: {{ .root.Release.Name }}
app.kubernetes.io/component: {{ .component }}
{{- end }}

{{/* The values of the fundus-platform dependency, as set here. */}}
{{- define "fundus-gateway.platformValues" -}}
{{- toJson (get .Values "fundus-platform" | default dict) }}
{{- end }}

{{/*
The values of a deployable's chart inside fundus-platform (`.name`:
`service-platform`, `service-proxy` or `app-platform`); `.root` is this
chart's context.
*/}}
{{- define "fundus-gateway.deployableValues" -}}
{{- $platform := include "fundus-gateway.platformValues" .root | fromJson }}
{{- toJson (get $platform .name | default dict) }}
{{- end }}

{{/*
Name of a deployable's resources, as its chart derives it:
`<release>-<name>` (`.name` and `.root` as above).
*/}}
{{- define "fundus-gateway.deployableName" -}}
{{- $values := include "fundus-gateway.deployableValues" . | fromJson }}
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
Name of the resources of a chart of this repository (`.name`:
`service-gateway` or `module-gateway`), as its helpers derive it:
`<release>-<name>`; `.root` is this chart's context.
*/}}
{{- define "fundus-gateway.subchartName" -}}
{{- $values := get .root.Values .name | default dict }}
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
`global.fundus` as the platform's charts read it, with their defaults and
its names rendered: `secretName`, `clusterNetworks`, `mtls.enabled`,
`mtls.issuerRef`.
*/}}
{{- define "fundus-gateway.globalFundus" -}}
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
Names of the fundus-platform dependency's resources, as its own helpers
derive them: `.root` is this chart's context, `.suffix` is optional and
`.max` (63 unless given) its length limit.
*/}}
{{- define "fundus-gateway.platformName" -}}
{{- $platform := include "fundus-gateway.platformValues" .root | fromJson }}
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

{{/*
Whether the gateway's database is the platform's bundled PostgreSQL, with
the platform's generated Secret (its superuser creates the gateway's roles).
*/}}
{{- define "fundus-gateway.bundledDatabase" -}}
{{- $platform := include "fundus-gateway.platformValues" . | fromJson }}
{{- if and .Values.secrets.generate (dig "postgresql" "enabled" false $platform) (dig "secrets" "generate" false $platform) }}true{{- end }}
{{- end }}

{{/*
The SQL of the database Job: creates `gateway_owner` (may create the
schema `gateway`, owns its tables, migrates them) and `gateway_app`
(no BYPASSRLS, owns no table) when missing, and sets both passwords. Waits
for PostgreSQL first.
*/}}
{{- define "fundus-gateway.databaseScript" -}}
until pg_isready --quiet; do sleep 2; done
psql --no-psqlrc --set ON_ERROR_STOP=1 --set owner_password="$OWNER_PASSWORD" --set app_password="$APP_PASSWORD" \
  --set journal_owner_password="$JOURNAL_OWNER_PASSWORD" --set journal_app_password="$JOURNAL_APP_PASSWORD" <<'SQL'
select format('create role %I login nosuperuser nocreatedb nocreaterole nobypassrls', name)
  from unnest(array['gateway_owner', 'gateway_app', 'gateway_journal_owner', 'gateway_journal_app']) as name
  where not exists (select from pg_roles where rolname = name) \gexec
alter role gateway_owner with login nosuperuser nocreatedb nocreaterole nobypassrls password :'owner_password';
alter role gateway_app with login nosuperuser nocreatedb nocreaterole nobypassrls password :'app_password';
grant connect on database fundus to gateway_owner, gateway_app;
grant create on database fundus to gateway_owner;
-- The erasure journal of the audit log, a database of its own.
alter role gateway_journal_owner with login nosuperuser nocreatedb nocreaterole nobypassrls password :'journal_owner_password';
alter role gateway_journal_app with login nosuperuser nocreatedb nocreaterole nobypassrls password :'journal_app_password';
select 'create database gateway_journal'
  where not exists (select from pg_database where datname = 'gateway_journal') \gexec
revoke connect, temporary on database gateway_journal from public;
grant connect on database gateway_journal to gateway_journal_owner, gateway_journal_app;
grant create on database gateway_journal to gateway_journal_owner;
\connect gateway_journal
revoke create on schema public from public;
SQL
{{- end }}

{{/*
The pod template of the database Job, dedented; `.root` is the chart
context. The Job is named after its hash (database-job.yaml).
*/}}
{{- define "fundus-gateway.databaseJobTemplate" -}}
metadata:
  labels:
    # Admitted by the bundled PostgreSQL like the gateway's replicas
    # (fundus-platform's postgresql.clientPodLabels).
    {{- include "fundus-gateway.clientPodLabels" .root | nindent 4 }}
    app.kubernetes.io/component: database
spec:
  restartPolicy: OnFailure
  automountServiceAccountToken: false
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    runAsGroup: 1000
    seccompProfile:
      type: RuntimeDefault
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
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]
{{- end }}

{{/*
Fails unless the fundus-platform values `.key` (`postgresql` or `valkey`)
admit the gateway's pods: `clientPodLabels` selects exactly the labels of
fundus-gateway.clientPodLabels.
*/}}
{{- define "fundus-gateway.assertClients" -}}
{{- $labels := include "fundus-gateway.clientPodLabels" .root | fromYaml }}
{{- $clients := dig .key "clientPodLabels" dict (include "fundus-gateway.platformValues" .root | fromJson) }}
{{- if ne (toJson $clients) (toJson $labels) }}
{{- fail (printf "fundus-platform.%s.clientPodLabels must be %s, the labels of the gateway's pods" .key (toJson $labels)) }}
{{- end }}
{{- end }}

{{/*
Checks what spans the charts: the gateway's base URL is the tenant's
address of the platform's `setup`; the domain of the demos is the
platform's, or neither has one; the registration of the product and of
the internal subscriber in fundus-platform names the Services of
service-gateway and module-gateway (values are not templated);
generated secrets are the ones those read; the bundled PostgreSQL and
Valkey admit the gateway, and Valkey has its ACL user.
*/}}
{{- define "fundus-gateway.validate" -}}
{{- $platform := include "fundus-gateway.platformValues" . | fromJson }}
{{- $sp := include "fundus-gateway.deployableValues" (dict "root" . "name" "service-platform") | fromJson }}
{{- $service := get .Values "service-gateway" | default dict }}
{{- $global := include "fundus-gateway.globalFundus" . | fromJson }}
{{- $prefix := "fundus-platform.service-platform" }}
{{- if dig "config" "sections" "products" "gateway" nil $sp }}
{{- fail (printf "%s.config.sections.products.gateway moved to service-gateway.config, the gateway's own fundus.config.yaml (README: Configuration)" $prefix) }}
{{- end }}
{{- $baseUrl := dig "config" "platform" "baseUrl" "" $service }}
{{- $scheme := dig "config" "platform" "publicScheme" "https" $sp }}
{{- with dig "config" "platform" "setup" "address" "" $sp }}
{{- if ne $baseUrl (printf "%s://%s" $scheme .) }}
{{- fail (printf "service-gateway.config.platform.baseUrl must be %s://%s, the tenant's address of %s.config.platform.setup (with its publicScheme)" $scheme . $prefix) }}
{{- end }}
{{- end }}
{{- with dig "config" "platform" "baseDomain" "" $sp }}
{{- if not (or (eq (urlParse $baseUrl).hostname .) (hasSuffix (printf ".%s" .) (urlParse $baseUrl).hostname)) }}
{{- fail (printf "service-gateway.config.platform.baseUrl must be on the platform's baseDomain (%s.config.platform.baseDomain), whose tenants issue the JWTs" $prefix) }}
{{- end }}
{{- end }}
{{- $demosUrl := (dig "config" "platform" "demos" dict $service | default dict).baseUrl }}
{{- $demosDomain := (dig "config" "platform" "demos" dict $sp | default dict).baseDomain }}
{{- if and $demosDomain (ne (toString $demosUrl) (printf "%s://%s" $scheme $demosDomain)) }}
{{- fail (printf "service-gateway.config.platform.demos.baseUrl must be %s://%s, the domain of the demos (%s.config.platform.demos.baseDomain): without it the gateway sends nothing to the platform for a demo, not even the confirmation of its deletion" $scheme $demosDomain $prefix) }}
{{- end }}
{{- if and $demosUrl (not $demosDomain) }}
{{- fail (printf "service-gateway.config.platform.demos.baseUrl needs %s.config.platform.demos.baseDomain, the same domain: the platform has no tenants below another one" $prefix) }}
{{- end }}
{{- if (dig "valkey" "enabled" false $platform) }}
{{- $users := list }}
{{- range dig "valkey" "users" list $platform }}
{{- $users = append $users .name }}
{{- end }}
{{- if not (has "gateway" $users) }}
{{- fail "fundus-platform.valkey.users must have the ACL user gateway, as which the gateway signs in to the bundled Valkey (README: Valkey)" }}
{{- end }}
{{- end }}
{{- /* The checks below depend on the release name, which `helm lint` does not have. */}}
{{- if or .Release.IsInstall .Release.IsUpgrade }}
{{- range $key := list "postgresql" "valkey" }}
{{- if dig $key "enabled" false $platform }}
{{- include "fundus-gateway.assertClients" (dict "root" $ "key" $key) }}
{{- end }}
{{- end }}
{{- $product := dig "products" "gateway" dict $sp }}
{{- if not $product }}
{{- fail (printf "%s.products.gateway is required: the registration of the gateway with the platform (README: Install)" $prefix) }}
{{- end }}
{{- $tls := dig "tls" "enabled" true $service }}
{{- $serviceName := include "fundus-gateway.subchartName" (dict "root" . "name" "service-gateway") }}
{{- $origins := list }}
{{- range $host := list $serviceName (printf "%s.%s" $serviceName $.Release.Namespace) (printf "%s.%s.svc" $serviceName $.Release.Namespace) (printf "%s.%s.svc.cluster.local" $serviceName $.Release.Namespace) }}
{{- $origins = append $origins (printf "%s://%s:%v" (ternary "https" "http" $tls) $host (dig "service" "port" 3000 $service)) }}
{{- end }}
{{- if not (has (toString $product.origin) $origins) }}
{{- fail (printf "%s.products.gateway.origin must be the Service of service-gateway, one of %s (values are not templated: set it for your release name)" $prefix (join ", " $origins)) }}
{{- end }}
{{- $moduleName := include "fundus-gateway.subchartName" (dict "root" . "name" "module-gateway") }}
{{- $moduleValues := get .Values "module-gateway" | default dict }}
{{- $modules := list }}
{{- range $host := list $moduleName (printf "%s.%s" $moduleName $.Release.Namespace) (printf "%s.%s.svc" $moduleName $.Release.Namespace) (printf "%s.%s.svc.cluster.local" $moduleName $.Release.Namespace) }}
{{- $modules = append $modules (printf "%s://%s:%v" (ternary "https" "http" $global.mtls.enabled) $host (dig "service" "port" 8080 $moduleValues)) }}
{{- end }}
{{- if not (has (toString (dig "module" "url" "" $product)) $modules) }}
{{- fail (printf "%s.products.gateway.module.url must be the Service of module-gateway, one of %s (values are not templated: set it for your release name)" $prefix (join ", " $modules)) }}
{{- end }}
{{- $subscriber := dig "internalSubscribers" "gateway" dict $sp }}
{{- if not $subscriber }}
{{- fail (printf "%s.internalSubscribers.gateway is required: the platform events the gateway handles (README: Install)" $prefix) }}
{{- end }}
{{- if ne (toString $subscriber.url) (printf "%s/api/gateway/v1/webhooks/platform" $product.origin) }}
{{- fail (printf "%s.internalSubscribers.gateway.url must be %s/api/gateway/v1/webhooks/platform" $prefix $product.origin) }}
{{- end }}
{{- if .Values.secrets.generate }}
{{- $secret := include "fundus-gateway.secretName" . }}
{{- if ne (tpl (dig "secrets" "existingSecret" "" $service) .) $secret }}
{{- fail (printf "service-gateway.secrets.existingSecret must be %s, the generated Secret" $secret) }}
{{- end }}
{{- range $entry := list (list "products" $product.secretRef "platform-client-secret") (list "internalSubscribers" $subscriber.secretRef "webhook-secret") }}
{{- $ref := index $entry 1 | default dict }}
{{- if or (ne (toString $ref.name) $secret) (ne (toString $ref.key) (index $entry 2)) }}
{{- fail (printf "%s.%s.gateway.secretRef must be { name: %s, key: %s }, the generated Secret" $prefix (index $entry 0) $secret (index $entry 2)) }}
{{- end }}
{{- end }}
{{- end }}
{{- end }}
{{- end }}

{{/* The generated Secret of the gateway (secrets.generate). */}}
{{- define "fundus-gateway.secretName" -}}
{{- include "fundus-gateway.suffixed" (dict "root" . "suffix" "secrets") }}
{{- end }}
