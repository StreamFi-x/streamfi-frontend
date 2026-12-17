# prediction-market-payout-preview

## Overview

POST endpoint that previews how channel-points payouts would be distributed if a specific outcome were declared as the winner of a prediction market, without actually resolving the prediction or modifying any state.

## Request

**Endpoint:** `POST /api/routes-f/prediction-market-payout-preview`

**Body:**
```json
{
  "prediction_id": "string (required)",
  "winning_outcome": "string (required)"
}
```

## Response

**Success (200):**
```json
{
  "prediction_id": "string",
  "winning_outcome": "string",
  "payouts": [
    {
      "viewer_id": "string",
      "points_staked": number,
      "points_paid": number
    }
  ],
  "total_winning_pot": number,
  "total_losing_pot": number,
  "total_payout": number
}
```

## Error Codes

- **400**: Invalid request body, missing required fields, or invalid winning_outcome
- **404**: Prediction not found
- **409**: Prediction is not in locked state (must be locked to preview payouts)

## Implementation Details

### Input Validation
- `prediction_id` must be a non-empty string
- `winning_outcome` must be a non-empty string
- Both fields are required

### Business Logic
- Prediction must exist in the system
- Prediction must be in "locked" status (not "open", "resolved", or "cancelled")
- `winning_outcome` must be one of the prediction's defined outcomes
- Payout calculation uses the formula:
  ```
  payout = stake + stake * (losingPot / winningPot)
  ```
  Each winner receives their own stake back, plus a proportional share of the losing side's pot
- If no one staked on the winning outcome, `payouts` is an empty array and no points are distributed
- This is a read-only operation; no state is modified

### Error Handling
Custom error classes provide precise error handling:
- `PredictionNotFoundError` → 404
- `InvalidWinningOutcomeError` → 400
- `PreviewNotAvailableError` → 409

## Testing

Comprehensive test coverage includes:
- **Success paths**: Valid payouts distribution with proportional calculations
- **Edge cases**:
  - No winning stakes (empty payouts array)
  - No stakes at all
  - Different winning outcomes on same prediction
- **Validation**: Missing/invalid fields, non-string parameters
- **State isolation**: Read-only property verified with duplicate calls
- **Error cases**: Unknown predictions, non-locked predictions
- **Malformed JSON**: Invalid request bodies

Test file: `__tests__/route.test.ts`

## Files

- `route.ts` - Next.js API route handler
- `types.ts` - TypeScript interfaces for request/response
- `store.ts` - Business logic for payout preview calculation
- `__tests__/route.test.ts` - Comprehensive test suite
- `README.md` - This file
