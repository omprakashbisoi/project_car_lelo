"""Standard pagination classes for CarLelo V2 REST APIs."""

from rest_framework.pagination import PageNumberPagination


class StandardResultsSetPagination(PageNumberPagination):
    """Consistent pagination supporting ?page= and ?page_size= up to 50 items."""

    page_size = 12
    page_size_query_param = "page_size"
    max_page_size = 50
