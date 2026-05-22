export const TOKEN_RESPONSE = {
  access_token: 'c9SQxWWhmdVRlyh0zh8gZDTkubVF',
  expires_in: 3599,
}

export const STK_PUSH_SUCCESS = {
  MerchantRequestID: '29115-34620561-1',
  CheckoutRequestID: 'ws_CO_123',
  ResponseCode: '0',
  ResponseDescription: 'Success. Request accepted for processing',
  CustomerMessage: 'Success. Request accepted for processing',
}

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
          { Name: 'PhoneNumber', Value: 254712345678 },
        ],
      },
    },
  },
}
