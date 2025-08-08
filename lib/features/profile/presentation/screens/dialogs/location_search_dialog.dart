import 'dart:convert';
import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';



class LocationSearchDialog extends StatefulWidget {
  final String currentLocation;
  final ThemeManager themeManager;
  final Function(String) onLocationSelected;

  const LocationSearchDialog({
    super.key,
    required this.currentLocation,
    required this.themeManager,
    required this.onLocationSelected,
  });

  @override
  State<LocationSearchDialog> createState() => _LocationSearchDialogState();
}

class _LocationSearchDialogState extends State<LocationSearchDialog> {
  final _searchController = TextEditingController();
  List<Map<String, dynamic>> _searchResults = [];
  bool _isSearching = false;

  @override
  void initState() {
    super.initState();
    _searchController.text =
        widget.currentLocation == 'N/A' ? '' : widget.currentLocation;
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _searchLocations(String query) async {
    if (query.length < 2) {
      setState(() => _searchResults = []);
      return;
    }

    setState(() => _isSearching = true);

    try {
      final response = await ApiService().get(
        '/api/places/autocomplete?input=$query',
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);

        if (data['statusCode'] == 200 && data['predictions'] != null) {
          final predictions = data['predictions'] as List;

          setState(() {
            _searchResults =
                predictions.map<Map<String, dynamic>>((prediction) {
                  final fullName = prediction.toString();
                  final shortName = fullName.split(',').first.trim();
                  return {'name': fullName, 'shortName': shortName};
                }).toList();
          });
        } else {
          // Fallback to mock data if API response format is unexpected
          _mockLocationSearch(query);
        }
      } else {
        // Fallback to mock data if API fails
        _mockLocationSearch(query);
      }
    } catch (e) {
      print('Location search error: $e');
      // Fallback to mock data
      _mockLocationSearch(query);
    }

    setState(() => _isSearching = false);
  }

  void _mockLocationSearch(String query) {
    // Mock location data for demonstration
    final mockLocations = [
      'New York, NY, USA',
      'Los Angeles, CA, USA',
      'Chicago, IL, USA',
      'Houston, TX, USA',
      'Phoenix, AZ, USA',
      'Philadelphia, PA, USA',
      'San Antonio, TX, USA',
      'San Diego, CA, USA',
      'Dallas, TX, USA',
      'San Jose, CA, USA',
      'London, UK',
      'Paris, France',
      'Tokyo, Japan',
      'Sydney, Australia',
      'Toronto, Canada',
      'Berlin, Germany',
      'Rome, Italy',
      'Madrid, Spain',
      'Amsterdam, Netherlands',
      'Stockholm, Sweden',
    ];

    final filtered =
        mockLocations
            .where(
              (location) =>
                  location.toLowerCase().contains(query.toLowerCase()),
            )
            .map(
              (location) => {
                'name': location,
                'shortName': location.split(',').first,
              },
            )
            .toList();

    setState(() => _searchResults = filtered);
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: widget.themeManager.cardColor,
      title: Text(
        'Edit Location',
        style: TextStyle(color: widget.themeManager.textColor),
      ),
      content: SizedBox(
        width: double.maxFinite,
        height: 400,
        child: Column(
          children: [
            TextField(
              controller: _searchController,
              decoration: InputDecoration(
                labelText: 'Search location',
                hintText: 'Enter city, state, or country',
                prefixIcon: const Icon(Icons.search),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                suffixIcon:
                    _isSearching
                        ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                        : null,
              ),
              style: TextStyle(color: widget.themeManager.textColor),
              onChanged: (value) {
                _searchLocations(value);
              },
            ),
            const SizedBox(height: 16),
            Expanded(
              child:
                  _searchResults.isEmpty
                      ? Center(
                        child: Text(
                          _searchController.text.isEmpty
                              ? 'Start typing to search locations'
                              : 'No locations found',
                          style: TextStyle(
                            color: widget.themeManager.textColor.withOpacity(
                              0.6,
                            ),
                          ),
                        ),
                      )
                      : ListView.builder(
                        itemCount: _searchResults.length,
                        itemBuilder: (context, index) {
                          final location = _searchResults[index];
                          return ListTile(
                            leading: Icon(
                              Icons.location_on,
                              color: widget.themeManager.primaryColor,
                            ),
                            title: Text(
                              location['shortName'],
                              style: TextStyle(
                                color: widget.themeManager.textColor,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            subtitle: Text(
                              location['name'],
                              style: TextStyle(
                                color: widget.themeManager.textColor
                                    .withOpacity(0.7),
                                fontSize: 12,
                              ),
                            ),
                            onTap: () {
                              widget.onLocationSelected(location['shortName']);
                              Navigator.pop(context);
                            },
                          );
                        },
                      ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(
            'Cancel',
            style: TextStyle(
              color: widget.themeManager.textColor.withOpacity(0.7),
            ),
          ),
        ),
        if (_searchController.text.isNotEmpty)
          ElevatedButton(
            onPressed: () {
              widget.onLocationSelected(_searchController.text);
              Navigator.pop(context);
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: widget.themeManager.primaryColor,
            ),
            child: const Text('Use Custom'),
          ),
      ],
    );
  }
}
