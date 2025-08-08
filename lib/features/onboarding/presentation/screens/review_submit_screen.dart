import 'dart:io';


import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/features/home/presentation/screens/home_screen.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:geolocator/geolocator.dart';
import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';


class ReviewSubmitScreen extends StatelessWidget {
  final String token;
  final String name;
  final String email;
  final String gender;
  final String bio;
  final List<String> interests;
  final String height;
  final String weight;
  final String hometown;
  final String job;
  final String education;
  final List<String> profilePictures;
  final String? selfiePath;
  final String? exercise;
  final String? drinking;
  final String? smoking;
  final String? lookingFor;
  final String? kids;
  final String? zodiac;
  final String? religion;

  const ReviewSubmitScreen({
    required this.token,
    required this.name,
    required this.email,
    required this.gender,
    required this.bio,
    required this.interests,
    required this.height,
    required this.weight,
    required this.hometown,
    required this.job,
    required this.education,
    required this.profilePictures,
    required this.selfiePath,
    this.exercise,
    this.drinking,
    this.smoking,
    this.lookingFor,
    this.kids,
    this.zodiac,
    this.religion,
    super.key,
  });

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(
      context,
    ); // Use the app-wide theme
    return Scaffold(
      appBar: AppBar(
        title: const Text('Review & Submit'),
        backgroundColor: themeManager.primaryColor,
        elevation: 0,
      ),
      body: Container(
        width: double.infinity,
        decoration: BoxDecoration(
          gradient: LinearGradient(
            colors: [
              themeManager.primaryColor.withOpacity(0.15),
              themeManager.accentColor.withOpacity(0.10),
            ],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Review your details',
                  style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                    color: themeManager.primaryColor,
                    fontWeight: FontWeight.bold,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 24),
                Card(
                  color: themeManager.cardColor,
                  elevation: 6,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(20.0),
                    child: Column(
                      children: [
                        ListTile(
                          leading: Icon(
                            Icons.person,
                            color: themeManager.primaryColor,
                          ),
                          title: Text(
                            name,
                            style: TextStyle(fontWeight: FontWeight.bold),
                          ),
                          subtitle: Text('Fishing Hook Name'),
                        ),
                        ListTile(
                          leading: Icon(
                            Icons.email,
                            color: themeManager.accentColor,
                          ),
                          title: Text(email),
                          subtitle: Text('Email'),
                        ),
                        ListTile(
                          leading: Icon(
                            Icons.male,
                            color: themeManager.primaryColor,
                          ),
                          title: Text(gender),
                          subtitle: Text('Gender'),
                        ),
                        ListTile(
                          leading: Icon(
                            Icons.info_outline,
                            color: themeManager.accentColor,
                          ),
                          title: Text(bio),
                          subtitle: Text('Bio'),
                        ),
                        ListTile(
                          leading: Icon(
                            Icons.star,
                            color: themeManager.primaryColor,
                          ),
                          title: Text(interests.join(', ')),
                          subtitle: Text('Interests'),
                        ),
                        Row(
                          children: [
                            Expanded(
                              child: ListTile(
                                leading: Icon(
                                  Icons.height,
                                  color: themeManager.primaryColor,
                                ),
                                title: Text('$height cm'),
                                subtitle: Text('Height'),
                              ),
                            ),
                            Expanded(
                              child: ListTile(
                                leading: Icon(
                                  Icons.monitor_weight,
                                  color: themeManager.accentColor,
                                ),
                                title: Text('$weight kg'),
                                subtitle: Text('Weight'),
                              ),
                            ),
                          ],
                        ),
                        ListTile(
                          leading: Icon(
                            Icons.home,
                            color: themeManager.primaryColor,
                          ),
                          title: Text(hometown),
                          subtitle: Text('Hometown'),
                        ),
                        ListTile(
                          leading: Icon(
                            Icons.work,
                            color: themeManager.primaryColor,
                          ),
                          title: Text(job),
                          subtitle: Text('Job'),
                        ),
                        ListTile(
                          leading: Icon(
                            Icons.school,
                            color: themeManager.accentColor,
                          ),
                          title: Text(education),
                          subtitle: Text('Education'),
                        ),
                        if (exercise != null)
                          ListTile(
                            leading: Icon(
                              Icons.fitness_center,
                              color: themeManager.primaryColor,
                            ),
                            title: Text(exercise!),
                            subtitle: Text('Exercise'),
                          ),
                        if (drinking != null)
                          ListTile(
                            leading: Icon(
                              Icons.local_bar,
                              color: themeManager.accentColor,
                            ),
                            title: Text(drinking!),
                            subtitle: Text('Drinking'),
                          ),
                        if (smoking != null)
                          ListTile(
                            leading: Icon(
                              Icons.smoking_rooms,
                              color: themeManager.primaryColor,
                            ),
                            title: Text(smoking!),
                            subtitle: Text('Smoking'),
                          ),
                        if (lookingFor != null)
                          ListTile(
                            leading: Icon(
                              Icons.search,
                              color: themeManager.accentColor,
                            ),
                            title: Text(lookingFor!),
                            subtitle: Text('Looking For'),
                          ),
                        if (kids != null)
                          ListTile(
                            leading: Icon(
                              Icons.child_care,
                              color: themeManager.primaryColor,
                            ),
                            title: Text(kids!),
                            subtitle: Text('Kids'),
                          ),
                        if (zodiac != null)
                          ListTile(
                            leading: Icon(
                              Icons.star,
                              color: themeManager.accentColor,
                            ),
                            title: Text(zodiac!),
                            subtitle: Text('Zodiac Sign'),
                          ),
                        if (religion != null)
                          ListTile(
                            leading: Icon(
                              Icons.self_improvement,
                              color: themeManager.primaryColor,
                            ),
                            title: Text(religion!),
                            subtitle: Text('Religion'),
                          ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 24),
                Text(
                  'Profile Pictures',
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(
                    color: themeManager.primaryColor,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  height: 100,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: profilePictures.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 12),
                    itemBuilder:
                        (context, index) => ClipRRect(
                          borderRadius: BorderRadius.circular(12),
                          child: Image.file(
                            File(profilePictures[index]),
                            width: 100,
                            height: 100,
                            fit: BoxFit.cover,
                            errorBuilder:
                                (_, __, ___) => Container(
                                  width: 100,
                                  height: 100,
                                  color: themeManager.errorColor.withOpacity(
                                    0.2,
                                  ),
                                  child: Icon(
                                    Icons.broken_image,
                                    color: themeManager.errorColor,
                                  ),
                                ),
                          ),
                        ),
                  ),
                ),
                const SizedBox(height: 32),
                ElevatedButton.icon(
                  onPressed: () async {
                    // Request location permission and get current position
                    bool serviceEnabled =
                        await Geolocator.isLocationServiceEnabled();
                    LocationPermission permission =
                        await Geolocator.checkPermission();
                    if (!serviceEnabled) {
                      await Geolocator.openLocationSettings();
                      return;
                    }
                    if (permission == LocationPermission.denied) {
                      permission = await Geolocator.requestPermission();
                      if (permission == LocationPermission.denied) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(
                              'Location permission is required to submit.',
                            ),
                          ),
                        );
                        return;
                      }
                    }
                    if (permission == LocationPermission.deniedForever) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(
                            'Location permissions are permanently denied.',
                          ),
                        ),
                      );
                      return;
                    }

                    Position position = await Geolocator.getCurrentPosition(
                      desiredAccuracy: LocationAccuracy.high,
                    );

                    final Map<String, String> fields = {
                      "token": token,
                      "name": name,
                      "email": email,
                      "gender": gender,
                      "bio": bio,
                      "height": height.toString(),
                      "weight": weight,
                      "hometown": hometown,
                      "job": job,
                      "education": education,
                      "exercise": exercise ?? "",
                      "drinking": drinking ?? "",
                      "smoking": smoking ?? "",
                      "lookingFor": lookingFor ?? "",
                      "kids": kids ?? "",
                      "zodiac": zodiac ?? "",
                      "religion": religion ?? "",
                      "latitude": position.latitude.toString(),
                      "longitude": position.longitude.toString(),
                      "interests": jsonEncode(interests),
                    };

                    final apiService = ApiService();
                    var response = await apiService.multipartPost(
                      '/api/users/register',
                      fields,
                      profilePictures,
                      selfiePath,
                      headers: {
                        'Authorization':
                            'Bearer $token', // Pass your token here
                      },
                    );

                    if (response.statusCode == 201) {
                      var responseBody = await response.stream.bytesToString();
                      print('User created: $responseBody');
                      final data = jsonDecode(responseBody);

                      // Store user and token
                      final prefs = await SharedPreferences.getInstance();
                      await prefs.setString(
                        'user',
                        jsonEncode(data['user'] ?? data),
                      );
                      await prefs.setString('token', data['token'] ?? token);

                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('User created successfully!')),
                      );

                      // Navigate to HomeScreen (replace with your actual home screen widget)
                      Navigator.pushAndRemoveUntil(
                        context,
                        MaterialPageRoute(
                          builder: (_) => HomeScreen(),
                        ), // Replace with your HomeScreen
                        (route) => false,
                      );
                    } else {
                      var errorBody = await response.stream.bytesToString();
                      print('Error: ${response.statusCode} - $errorBody');
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(
                            'Error: ${response.statusCode}\n$errorBody',
                          ),
                        ),
                      );
                    }
                  },
                  icon: Icon(Icons.check_circle, color: Colors.white),
                  label: const Text(
                    'Submit',
                    style: TextStyle(fontWeight: FontWeight.bold),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: themeManager.primaryColor,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    elevation: 4,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
