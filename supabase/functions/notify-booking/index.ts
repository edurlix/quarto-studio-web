// Supabase Edge Function: notify-booking
// Despliegue:
//   supabase secrets set RESEND_API_KEY=re_xxxxxxxxx
//   supabase secrets set STUDIO_NOTIFY_EMAIL=elquartostudio@gmail.com
//   supabase secrets set RESEND_FROM_EMAIL="Quarto Studio <onboarding@resend.dev>"
//   supabase functions deploy notify-booking --no-verify-jwt
//
// Seguridad:
//   - Verifica en PostgreSQL (via service_role) que bookingCode exista realmente
//     en public.bookings y que no haya sido notificado previamente (notified_at is null).
//   - Construye el correo usando exclusivamente los datos guardados en la base de datos
//     para impedir correos falsos o manipulados desde el cliente.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

interface AddonItem {
  name: string;
  quantity: number;
  lineTotalRD: number;
}

interface BookingRow {
  booking_code: string;
  service_category: 'rental' | 'podcast';
  plan_name: string;
  billing_unit: 'hour' | 'month';
  booking_date: string;
  start_minute: number;
  end_minute: number;
  duration_hours: number;
  session_index: number;
  addons: AddonItem[] | null;
  subtotal_rd: number;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  notes: string;
  notified_at: string | null;
}

function formatMinute12h(totalMinutes: number): string {
  const h24 = Math.floor(totalMinutes / 60);
  const min = totalMinutes % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${min.toString().padStart(2, '0')} ${period}`;
}

function formatRD(amount: number): string {
  return `RD$${Math.round(amount).toLocaleString('en-US')}`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanPhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const studioEmail =
      Deno.env.get('STUDIO_NOTIFY_EMAIL') || 'elquartostudio@gmail.com';
    const fromEmail =
      Deno.env.get('RESEND_FROM_EMAIL') ||
      'Quarto Studio Reservas <onboarding@resend.dev>';

    if (!resendApiKey) {
      return jsonResponse(
        { error: 'Falta configurar el secreto RESEND_API_KEY en Supabase.' },
        500
      );
    }

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        { error: 'Faltan variables internas de Supabase en la Edge Function.' },
        500
      );
    }

    const body = (await req.json()) as { bookingCode?: string };
    const bookingCode =
      typeof body.bookingCode === 'string' ? body.bookingCode.trim() : '';

    if (!bookingCode || !/^QS-[A-Z0-9-]{4,20}$/i.test(bookingCode)) {
      return jsonResponse({ error: 'Código de reserva inválido.' }, 400);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 1. Verificar que la reserva exista realmente en public.bookings
    const { data: rows, error: dbError } = await admin
      .from('bookings')
      .select(
        'booking_code, service_category, plan_name, billing_unit, booking_date, start_minute, end_minute, duration_hours, session_index, addons, subtotal_rd, customer_name, customer_phone, customer_email, notes, notified_at'
      )
      .eq('booking_code', bookingCode)
      .order('session_index', { ascending: true });

    if (dbError) {
      return jsonResponse(
        { error: 'Error verificando la reserva en base de datos.' },
        500
      );
    }

    const bookings = (rows || []) as BookingRow[];
    if (bookings.length === 0) {
      return jsonResponse({ error: 'Reserva no encontrada.' }, 404);
    }

    // 2. Evitar correos duplicados / reenvíos abusivos
    if (bookings.some((b) => Boolean(b.notified_at))) {
      return jsonResponse({ ok: true, alreadyNotified: true }, 200);
    }

    // 3. Reclamar atomicamente la notificacion antes de llamar a Resend
    const claimedAt = new Date().toISOString();
    const { data: claimedRows, error: claimError } = await admin
      .from('bookings')
      .update({ notified_at: claimedAt })
      .eq('booking_code', bookingCode)
      .is('notified_at', null)
      .select('booking_code');

    if (claimError || !claimedRows || claimedRows.length === 0) {
      return jsonResponse({ ok: true, alreadyNotified: true }, 200);
    }

    // 4. Construir correo exclusivamente desde los datos verificados en PostgreSQL
    const lead = bookings[0];
    const addons = Array.isArray(lead.addons) ? lead.addons : [];

    const sessionsHtml = bookings
      .map((s, idx) => {
        const range = `${formatMinute12h(s.start_minute)} - ${formatMinute12h(
          s.end_minute
        )}`;
        return `<li style="margin:6px 0;"><strong>${
          bookings.length > 1 ? `Sesión ${idx + 1}: ` : ''
        }${escapeHtml(s.booking_date)}</strong> · ${range} (${
          lead.duration_hours
        } h)</li>`;
      })
      .join('');

    const addonsHtml =
      addons.length > 0
        ? addons
            .map(
              (a) =>
                `<li style="margin:4px 0;">${escapeHtml(String(a.name || ''))} x${
                  Number(a.quantity) || 1
                } — <strong>${formatRD(Number(a.lineTotalRD) || 0)}</strong></li>`
            )
            .join('')
        : '<li style="color:#6D7094;">Sin adicionales seleccionados</li>';

    const phoneDigits = cleanPhoneDigits(lead.customer_phone);
    const whatsappHref = phoneDigits
      ? `https://wa.me/${phoneDigits}`
      : undefined;

    const categoryLabel =
      lead.service_category === 'podcast'
        ? 'Producción de Podcast'
        : 'Renta de Estudio';

    const subject = `Nueva reserva ${lead.booking_code} · ${lead.plan_name} (${lead.booking_date} ${formatMinute12h(
      lead.start_minute
    )})`;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#F7F7FA; padding:24px; color:#161455;">
        <div style="max-width:600px; margin:0 auto; background:#FFFFFF; border:1px solid #E4E6F2;">
          <div style="background:#161455; padding:28px 32px; color:#FFFFFF;">
            <p style="margin:0; font-size:11px; letter-spacing:1.4px; text-transform:uppercase; color:#fec959; font-weight:700;">
              QUARTO STUDIO · NUEVA RESERVA
            </p>
            <h1 style="margin:10px 0 6px; font-size:24px; color:#FFFFFF;">
              ${escapeHtml(lead.plan_name)}
            </h1>
            <p style="margin:0; font-size:13px; color:#C5C8E8;">
              Código: <strong>${escapeHtml(lead.booking_code)}</strong> · ${categoryLabel}
            </p>
          </div>

          <div style="padding:28px 32px;">
            <h2 style="margin:0 0 12px; font-size:13px; letter-spacing:1px; text-transform:uppercase; color:#6F7294;">Fecha y horario bloqueado</h2>
            <ul style="margin:0 0 24px; padding-left:18px; font-size:14px; color:#161455;">
              ${sessionsHtml}
            </ul>

            <h2 style="margin:0 0 12px; font-size:13px; letter-spacing:1px; text-transform:uppercase; color:#6F7294;">Datos de contacto del cliente</h2>
            <div style="background:#F7F7FA; padding:16px 18px; margin-bottom:24px; font-size:14px; color:#161455;">
              <p style="margin:0 0 6px;"><strong>Nombre:</strong> ${escapeHtml(lead.customer_name)}</p>
              <p style="margin:0 0 6px;"><strong>Teléfono / WhatsApp:</strong> ${escapeHtml(lead.customer_phone)}</p>
              <p style="margin:0 0 6px;"><strong>Correo:</strong> <a href="mailto:${escapeHtml(lead.customer_email)}" style="color:#161455;">${escapeHtml(lead.customer_email)}</a></p>
              ${
                lead.notes
                  ? `<p style="margin:10px 0 0; padding-top:10px; border-top:1px solid #E4E6F2;"><strong>Notas:</strong> ${escapeHtml(lead.notes)}</p>`
                  : ''
              }
            </div>

            ${
              whatsappHref
                ? `<div style="margin-bottom:24px;">
                    <a href="${whatsappHref}" style="display:inline-block; background:#45b6a4; color:#FFFFFF; text-decoration:none; font-weight:700; padding:12px 20px; font-size:13px; letter-spacing:0.6px; text-transform:uppercase;">
                      Escribir por WhatsApp al cliente
                    </a>
                  </div>`
                : ''
            }

            <h2 style="margin:0 0 12px; font-size:13px; letter-spacing:1px; text-transform:uppercase; color:#6F7294;">Detalle económico</h2>
            <ul style="margin:0 0 16px; padding-left:18px; font-size:14px; color:#34365C;">
              ${addonsHtml}
            </ul>

            <div style="border-top:2px solid #161455; padding-top:16px; display:flex; justify-content:space-between; align-items:baseline;">
              <span style="font-size:14px; font-weight:600; color:#161455;">Subtotal estimado (*impuestos no incluidos)</span>
              <span style="font-size:22px; font-weight:800; color:#161455; margin-left:12px;">${formatRD(lead.subtotal_rd)}</span>
            </div>

            <p style="margin:20px 0 0; font-size:12px; color:#6F7294;">
              Estado actual en calendario: <strong>Pendiente de depósito</strong>. Actualiza el estado a <code>confirmed</code> o <code>cancelled</code> en Supabase una vez gestionado el depósito.
            </p>
          </div>
        </div>
      </div>
    `;

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [studioEmail],
        reply_to: lead.customer_email,
        subject,
        html,
      }),
    });

    const resendData = await resendRes.json();

    if (!resendRes.ok) {
      // Liberar notified_at para permitir reintento si Resend fallo temporalmente
      await admin
        .from('bookings')
        .update({ notified_at: null })
        .eq('booking_code', bookingCode)
        .eq('notified_at', claimedAt);

      return jsonResponse(
        {
          error: 'Error enviando correo con Resend',
          details: resendData,
        },
        502
      );
    }

    return jsonResponse({ ok: true, id: resendData.id }, 200);
  } catch (err) {
    return jsonResponse(
      {
        error: err instanceof Error ? err.message : 'Error inesperado',
      },
      400
    );
  }
});
