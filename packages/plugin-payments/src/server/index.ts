/**
 * Controller surface for `@getloopscale/loopzero-plugin-payments`.
 *
 * Split from the package root so the decorator runtime (`@getloopscale/loopzero-http`, an OPTIONAL peer) is only
 * loaded by an app that extends the controller. An app calling `processWebhook` directly installs
 * nothing extra.
 */
export { StripeWebhookControllerBase } from './webhook-controller.js'
