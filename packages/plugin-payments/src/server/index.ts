/**
 * Controller surface for `loopzero-plugin-payments`.
 *
 * Split from the package root so the decorator runtime (`loopzero-http`, an OPTIONAL peer) is only
 * loaded by an app that extends the controller. An app calling `processWebhook` directly installs
 * nothing extra.
 */
export { StripeWebhookControllerBase } from './webhook-controller.js'
