/**
 * Daraja API response fixtures for unit / integration tests.
 *
 * ⚠️  All values are FAKE — generated for testing only.
 *     No real credentials or tokens are present.
 *     Values are intentionally low-entropy to avoid secret-scanner alerts.
 */

// ── Auth ──────────────────────────────────────────────────────────────────────

export const TOKEN_RESPONSE = {
  // Replaced high-entropy string — was flagged by GitGuardian as a real token.
  // This value is intentionally short and obviously fake.
  access_token: 'test-sandbox-access-token',
  expires_in: 3599,
}

// ── STK Push ──────────────────────────────────────────────────────────────────

export const STK_PUSH_SUCCESS = {
  MerchantRequestID: '29115-34620561-1',
  CheckoutRequestID: 'ws_CO_123',
  ResponseCode: '0',
  ResponseDescription: 'Success. Request accepted for processing',
  CustomerMessage: 'Success. Request accepted for processing',
}

export const STK_PUSH_ERROR = {
  requestId: '29115-34620561-2',
  errorCode: '400.008.02',
  errorMessage: 'Bad Request - Invalid Credentials',
}

export const STK_QUERY_SUCCESS = {
  ResponseCode: '0',
  ResponseDescription: 'The service request has been accepted successfully.',
  MerchantRequestID: '29115-34620561-1',
  CheckoutRequestID: 'ws_CO_123',
  ResultCode: '0',
  ResultDesc: 'The service request is processed successfully.',
}

export const STK_QUERY_PENDING = {
  ResponseCode: '0',
  ResponseDescription: 'The service request has been accepted successfully.',
  MerchantRequestID: '29115-34620561-1',
  CheckoutRequestID: 'ws_CO_123',
  ResultCode: '1032',
  ResultDesc: 'Request cancelled by user.',
}

// ── STK Callbacks ─────────────────────────────────────────────────────────────

export const STK_CALLBACK_SUCCESS = {
  Body: {
    stkCallback: {
      MerchantRequestID: '29115-34620561-1',
      CheckoutRequestID: 'ws_CO_123',
      ResultCode: 0,
      ResultDesc: 'The service request is processed successfully.',
      CallbackMetadata: {
        Item: [
          { Name: 'Amount', Value: 1 },
          { Name: 'MpesaReceiptNumber', Value: 'QGH12345' },
          { Name: 'TransactionDate', Value: 20_241_201_120_000 },
          { Name: 'PhoneNumber', Value: 254_712_345_678 },
        ],
      },
    },
  },
}

export const STK_CALLBACK_FAILED = {
  Body: {
    stkCallback: {
      MerchantRequestID: '29115-34620561-1',
      CheckoutRequestID: 'ws_CO_123',
      ResultCode: 1032,
      ResultDesc: 'Request cancelled by user.',
    },
  },
}

export const STK_CALLBACK_INSUFFICIENT_FUNDS = {
  Body: {
    stkCallback: {
      MerchantRequestID: '29115-34620561-3',
      CheckoutRequestID: 'ws_CO_456',
      ResultCode: 1,
      ResultDesc: 'The balance is insufficient for the transaction.',
    },
  },
}

// ── C2B ───────────────────────────────────────────────────────────────────────

export const C2B_REGISTER_SUCCESS = {
  OriginatorConversationID: 'test-originator-c2b-register',
  ConversationID: 'test-conversation-c2b-register',
  ResponseDescription: 'success',
}

export const C2B_SIMULATE_SUCCESS = {
  OriginatorConversationID: 'test-originator-c2b-simulate',
  ConversationID: 'test-conversation-c2b-simulate',
  ResponseDescription: 'Accept the service request successfully.',
}

export const C2B_PAYMENT_NOTIFICATION = {
  TransactionType: 'Pay Bill',
  TransID: 'QGH12345',
  TransTime: '20241201120000',
  TransAmount: '100',
  BusinessShortCode: '174379',
  BillRefNumber: 'account123',
  InvoiceNumber: '',
  OrgAccountBalance: '10000',
  ThirdPartyTransID: '',
  MSISDN: '254712345678',
  FirstName: 'John',
  MiddleName: 'A',
  LastName: 'Doe',
}

// ── B2C ───────────────────────────────────────────────────────────────────────

export const B2C_SUCCESS = {
  ConversationID: 'test-conversation-b2c',
  OriginatorConversationID: 'test-originator-b2c',
  ResponseCode: '0',
  ResponseDescription: 'Accept the service request successfully.',
}

export const B2C_RESULT_SUCCESS = {
  Result: {
    ResultType: 0,
    ResultCode: 0,
    ResultDesc: 'The service request is processed successfully.',
    OriginatorConversationID: 'test-originator-b2c',
    ConversationID: 'test-conversation-b2c',
    TransactionID: 'QGH12345',
    ResultParameters: {
      ResultParameter: [
        { Key: 'TransactionAmount', Value: 100 },
        { Key: 'TransactionReceipt', Value: 'QGH12345' },
        { Key: 'ReceiverPartyPublicName', Value: '254712345678 - John Doe' },
        { Key: 'TransactionCompletedDateTime', Value: '01.12.2024 12:00:00' },
        { Key: 'B2CUtilityAccountAvailableFunds', Value: 5_000 },
        { Key: 'B2CWorkingAccountAvailableFunds', Value: 10_000 },
      ],
    },
    ReferenceData: {
      ReferenceItem: {
        Key: 'QueueTimeoutURL',
        Value: 'https://example.com/api/mpesa/timeout',
      },
    },
  },
}

export const B2C_RESULT_FAILED = {
  Result: {
    ResultType: 0,
    ResultCode: 2001,
    ResultDesc: 'The initiator information is invalid.',
    OriginatorConversationID: 'test-originator-b2c-fail',
    ConversationID: 'test-conversation-b2c-fail',
    TransactionID: '',
  },
}

// ── B2B ───────────────────────────────────────────────────────────────────────

export const B2B_SUCCESS = {
  ConversationID: 'test-conversation-b2b',
  OriginatorConversationID: 'test-originator-b2b',
  ResponseCode: '0',
  ResponseDescription: 'Accept the service request successfully.',
}

// ── Account Balance ───────────────────────────────────────────────────────────

export const BALANCE_SUCCESS = {
  ConversationID: 'test-conversation-balance',
  OriginatorConversationID: 'test-originator-balance',
  ResponseCode: '0',
  ResponseDescription: 'Accept the service request successfully.',
}

export const BALANCE_RESULT = {
  Result: {
    ResultType: 0,
    ResultCode: 0,
    ResultDesc: 'The service request is processed successfully.',
    OriginatorConversationID: 'test-originator-balance',
    ConversationID: 'test-conversation-balance',
    TransactionID: 'QGH12345',
    ResultParameters: {
      ResultParameter: [
        {
          Key: 'AccountBalance',
          Value: 'Working Account|KES|10000.00|10000.00|0.00|0.00',
        },
        { Key: 'BOCompletedTime', Value: '01.12.2024 12:00:00' },
      ],
    },
  },
}

// ── Reversal ──────────────────────────────────────────────────────────────────

export const REVERSAL_SUCCESS = {
  ConversationID: 'test-conversation-reversal',
  OriginatorConversationID: 'test-originator-reversal',
  ResponseCode: '0',
  ResponseDescription: 'Accept the service request successfully.',
}

export const REVERSAL_RESULT_SUCCESS = {
  Result: {
    ResultType: 0,
    ResultCode: 0,
    ResultDesc: 'The service request is processed successfully.',
    OriginatorConversationID: 'test-originator-reversal',
    ConversationID: 'test-conversation-reversal',
    TransactionID: 'QGH12345',
  },
}

// ── Transaction Status ────────────────────────────────────────────────────────

export const TX_STATUS_SUCCESS = {
  ConversationID: 'test-conversation-txstatus',
  OriginatorConversationID: 'test-originator-txstatus',
  ResponseCode: '0',
  ResponseDescription: 'Accept the service request successfully.',
}

export const TX_STATUS_RESULT = {
  Result: {
    ResultType: 0,
    ResultCode: 0,
    ResultDesc: 'The service request is processed successfully.',
    OriginatorConversationID: 'test-originator-txstatus',
    ConversationID: 'test-conversation-txstatus',
    TransactionID: 'QGH12345',
    ResultParameters: {
      ResultParameter: [
        { Key: 'TransactionStatus', Value: 'Completed' },
        { Key: 'TransactionAmount', Value: 100 },
        { Key: 'DebitAccountType', Value: 'Utility Account' },
        { Key: 'InitiatedTime', Value: '20241201120000' },
        { Key: 'CreditPartyPublicName', Value: '254712345678 - John Doe' },
        { Key: 'DebitPartyPublicName', Value: '174379 - Test Business' },
      ],
    },
  },
}

// ── QR Code ───────────────────────────────────────────────────────────────────

export const QR_SUCCESS = {
  ResponseCode: '00',
  ResponseDescription: 'The service request is processed successfully.',
  // Fake placeholder — a real response carries a PNG as a base64 string
  QRCode: 'data:image/png;base64,FAKE_QR_DATA_FOR_TESTING_ONLY',
}

// ── Tax Remittance ────────────────────────────────────────────────────────────

export const TAX_REMIT_SUCCESS = {
  ConversationID: 'test-conversation-tax',
  OriginatorConversationID: 'test-originator-tax',
  ResponseCode: '0',
  ResponseDescription: 'Accept the service request successfully.',
}

// ── Bill Manager ──────────────────────────────────────────────────────────────

export const BILL_OPT_IN_SUCCESS = {
  rescode: '200',
  resmsg: 'Your request has been received and is being processed.',
}

export const BILL_INVOICE_SUCCESS = {
  rescode: '200',
  resmsg: 'Your request has been received and is being processed.',
}

// ── Webhook helpers ───────────────────────────────────────────────────────────

/** Known secret used in webhook HMAC tests — obviously fake test value. */
export const WEBHOOK_TEST_SECRET = 'test-webhook-secret-for-unit-tests'

/** Raw payload string paired with WEBHOOK_TEST_SECRET for HMAC assertion. */
export const WEBHOOK_PAYLOAD_RAW = JSON.stringify(STK_CALLBACK_SUCCESS)
