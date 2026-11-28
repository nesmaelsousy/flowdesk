<?php

use Illuminate\Support\Facades\Route;

Route::view('/', 'flowdesk');
Route::view('/flowdesk', 'flowdesk');
Route::view('/{path}', 'flowdesk')->where('path', '^(?!api(?:/|$)|sanctum(?:/|$)).*$');
