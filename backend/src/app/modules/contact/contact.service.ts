import { Injectable } from '@nestjs/common';
import { sendEmail } from '../../utils/email';
import { ContactPayload } from './contact.validation';

// Inbox that receives contact form submissions.
const CONTACT_EMAIL = 'info.onersys@gmail.com';

const TOPIC_LABELS: Record<ContactPayload['topic'], string> = {
  BOOKING: 'Booking or slot issue',
  REFUND: 'Refund or payment',
  OWNER_REGISTRATION: 'List my turf',
  PARTNERSHIP: 'Partnership',
  FEEDBACK: 'Feedback',
  OTHER: 'Something else',
};

@Injectable()
export class ContactService {
  async send(payload: ContactPayload) {
    const topicLabel = TOPIC_LABELS[payload.topic] ?? 'General enquiry';

    await sendEmail({
      to: CONTACT_EMAIL,
      replyTo: payload.email,
      subject: topicLabel,
      templateName: 'contact',
      templateData: {
        name: payload.name,
        email: payload.email,
        topic: topicLabel,
        message: payload.message,
      },
    });
  }
}