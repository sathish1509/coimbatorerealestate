import { adminEnquiryService as enquiryService } from '@/apps/admin/services/adminEnquiryService';

export const adminVisitService = {
  extractScheduledVisits(enquiries) {
    return (enquiries || [])
      .filter((e) => e.visit_date || e.status === 'Visit scheduled' || e.status === 'Visited')
      .sort((a, b) => String(a.visit_date || '9999').localeCompare(String(b.visit_date || '9999')));
  },

  async markVisited(enquiryId) {
    return enquiryService.updateAdmin(enquiryId, { status: 'Visited' });
  },

  async reschedule(enquiryId, visitDate, visitTime) {
    return enquiryService.updateAdmin(enquiryId, {
      status: 'Visit scheduled',
      visit_date: visitDate,
      visit_time: visitTime,
    });
  },
};

export const visitService = adminVisitService;

