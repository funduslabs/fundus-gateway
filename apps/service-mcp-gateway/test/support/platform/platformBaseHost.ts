/**
 * The base domain of the real platform in the tests, without its port: the
 * operator's host, and each tenant's host is `<slug>.<base>`. Requests name it
 * in `Host`; they all go to `service-gateway` on 127.0.0.1.
 */
export const platformBaseHost = "fundus.test";
