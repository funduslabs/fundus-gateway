{{/* Chart name, `module-mcp-gateway` unless overridden. */}}
{{- define "module-mcp-gateway.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/* Name of the resources: `<release>-module-mcp-gateway`. */}}
{{- define "module-mcp-gateway.fullname" -}}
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

{{- define "module-mcp-gateway.labels" -}}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{ include "module-mcp-gateway.selectorLabels" . }}
app.kubernetes.io/version: {{ .Values.image.tag | default .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/part-of: fundus
{{- end }}

{{- define "module-mcp-gateway.selectorLabels" -}}
app.kubernetes.io/name: {{ include "module-mcp-gateway.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/component: module
{{- end }}

{{- define "module-mcp-gateway.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}
{{- default (include "module-mcp-gateway.fullname" .) .Values.serviceAccount.name }}
{{- else }}
{{- default "default" .Values.serviceAccount.name }}
{{- end }}
{{- end }}

{{- define "module-mcp-gateway.image" -}}
{{- if .Values.image.digest }}
{{- printf "%s@%s" .Values.image.repository .Values.image.digest }}
{{- else }}
{{- printf "%s:%s" .Values.image.repository (.Values.image.tag | default .Chart.AppVersion) }}
{{- end }}
{{- end }}

{{/*
The `moduleMcpGateway` section of its fundus.config.yaml: with mutual TLS
the files of its certificate of the internal authority, which is also the
only authority of its clients (the platform's gateway); with the guided tour
the build that has it.
*/}}
{{- define "module-mcp-gateway.config" -}}
{{- $section := dict "logLevel" .Values.logLevel }}
{{- if .Values.tour.enabled }}
{{- $_ := set $section "directory" "/srv-tour" }}
{{- end }}
{{- if .Values.global.fundus.mtls.enabled }}
{{- $_ := set $section "tls" (dict "certificateFile" "/etc/fundus-tls/tls.crt" "privateKeyFile" "/etc/fundus-tls/tls.key" "authorityFile" "/etc/fundus-tls/ca.crt") }}
{{- end }}
{{- toYaml (dict "moduleMcpGateway" $section) }}
{{- end }}

{{/* Labels of the pods of service-gateway, the module proxy, the only client. */}}
{{- define "module-mcp-gateway.gatewayPodLabels" -}}
{{- if .Values.networkPolicy.gatewayPodLabels }}
{{- toYaml .Values.networkPolicy.gatewayPodLabels }}
{{- else -}}
app.kubernetes.io/name: service-gateway
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}
{{- end }}
