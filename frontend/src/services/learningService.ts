/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import { checkpointService } from "./learning/checkpointService";
import { materialService } from "./learning/materialService";

export const learningService = {
  ...materialService,
  ...checkpointService,
};

export { socraticService } from "./learning/socraticService";
