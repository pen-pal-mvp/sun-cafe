import { NextResponse } from 'next/server';
import Stripe from 'stripe';

export async function POST(req: Request) {
  try {
    const { user_id, email, is_returning, lang, learn } = await req.json();

    if (!user_id || !email) {
      return NextResponse.json(
        { error: 'User ID and Email are required.' },
        { status: 400 }
      );
    }

    if (!process.env.STRIPE_SECRET_KEY) {
      console.error('Missing STRIPE_SECRET_KEY');
      return NextResponse.json(
        { error: 'Stripe secret key is not configured.' },
        { status: 500 }
      );
    }

    const nativeLanguage = lang || 'ko';
    const isKo = nativeLanguage === 'ko' || nativeLanguage === 'Korean';
    const learningLanguage = learn || (isKo ? 'ja' : 'ko');

    let priceId = '';
    let paymentMethodTypes: Stripe.Checkout.SessionCreateParams.PaymentMethodType[] = [];

    // 韓国語（ko）の場合
    if (isKo) {
      priceId = process.env.STRIPE_PRICE_ID_KRW || '';
      paymentMethodTypes = ['card', 'kakao_pay'];
    }
    // 日本語（ja）またはその他の場合
    else {
      priceId = process.env.STRIPE_PRICE_ID_JPY || '';
      paymentMethodTypes = ['card'];
    }

    if (!priceId) {
      console.error(`Missing Stripe Price ID for language: ${nativeLanguage}`);
      return NextResponse.json(
        { error: 'Stripe Price ID is not configured properly.' },
        { status: 500 }
      );
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2023-10-16' as any,
    });

    const origin =
      req.headers.get('origin') ||
      process.env.NEXT_PUBLIC_BASE_URL ||
      'http://localhost:3000';

    const successPath = is_returning ? '/profile' : '/profile/new';

    const cancelParams = new URLSearchParams({
      lang: isKo ? 'ko' : 'ja',
      learn: learningLanguage,
    });
    if (is_returning) {
      cancelParams.set('returning', 'true');
    }

    const sharedMetadata = {
      user_id: user_id,
      email: email,
      native_language: isKo ? 'ko' : 'ja',
      learning_language: learningLanguage,
    };

    const session = await stripe.checkout.sessions.create({
      payment_method_types: paymentMethodTypes,
      mode: 'subscription',
      locale: isKo ? 'ko' : 'ja',
      // 初回登録者のみプロモーションコード（NOELCAFE）入力欄を表示
      allow_promotion_codes: !is_returning,
      customer_email: email,
      client_reference_id: user_id,
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: `${origin}${successPath}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout?${cancelParams.toString()}`,
      metadata: sharedMetadata,
      subscription_data: {
        metadata: sharedMetadata,
      },
    });

    return NextResponse.json({ url: session.url });
  } catch (error: any) {
    console.error('Stripe Checkout Error:', error);
    return NextResponse.json(
      { error: error.message || 'Checkout session creation failed.' },
      { status: 500 }
    );
  }
}